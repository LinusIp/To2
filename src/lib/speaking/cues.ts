// Cue names for the speaking tutor (the "speaking" section: a friendly teen who writes an English phrase
// on the board, then turns to the learner, shows where to use it, talks and listens). The lesson scripts (speaking-scripts) tag lines with these names; anything they call
// differently is mapped here, so the script files never have to change for the animator.
//
// Two kinds of cue:
//   - one-shot gestures: played once on top of whatever he is doing (wave, nod, shrug, …)
//   - base modes: what he does in between (idle_chill, talk_casual, listen). Normally these follow the
//     per-frame input (talking / listening / thinking), but a script may name them too.
// `think` is both: playCue("think") is a 2.4 s hand-to-chin; the `thinking` STATE holds that pose.

export const ONE_SHOT_CUES = [
  "wave",
  "nod",
  "head_shake",
  "shrug",
  "thumbs_up",
  "laugh",
  "think",
  "point_to_you",
  "celebrate",
  "oops",
  // added from the speaking-scripts list (src/config/courses/english/speaking/cues.ts on that branch)
  "clap",
  "cup_ear",
  "hand_on_heart",
  "phone_call",
  "point_away",
  // board cues: after he writes a phrase (the host gives the phrase's position as the aim target)
  "present_board",
  "point_board",
  "ta_da",
  // v3 (the owner's sample video): arms folded across the chest
  "fold_arms",
] as const;
export type OneShotCue = (typeof ONE_SHOT_CUES)[number];

export const BASE_CUES = ["idle_chill", "talk_casual", "listen"] as const;
export type BaseCue = (typeof BASE_CUES)[number];

export type CueName = OneShotCue | BaseCue;

/**
 * Cues the scripts mark `loop: true`: played with { hold: true } they stay in their key pose until
 * releaseCue() (e.g. "hmm, let me think" held while the AI answers; a pretend phone call).
 * The base cues (talk_casual, listen, idle_chill) are states and always last until released.
 */
export const HOLDABLE_CUES: readonly OneShotCue[] = ["think", "phone_call", "point_board", "cup_ear", "fold_arms"];
/** Cues about the board: they aim at a point on it, so they play even right after he turns from it. */
export const BOARD_CUES: readonly OneShotCue[] = ["present_board", "point_board", "ta_da"];
export const CUE_NAMES: readonly CueName[] = [...BASE_CUES, ...ONE_SHOT_CUES];

/** The tutor's base states. */
export type SpeakState = "idle" | "speaking" | "listening" | "thinking";
export const BASE_CUE_STATE: Record<BaseCue, SpeakState> = { idle_chill: "idle", talk_casual: "speaking", listen: "listening" };

/**
 * Other names for the same cues (other agents' scripts, the board tutors' gesture names, plain words).
 * Keys are already normalised (lower snake_case). Add a row here when a script uses a new word.
 */
export const CUE_ALIASES: Readonly<Record<string, CueName>> = {
  // board tutor gesture names (src/lib/tutor/gestures.ts)
  thumbsup: "thumbs_up",
  shake: "head_shake",
  cheer: "celebrate",
  point: "point_to_you",
  ponder: "think",
  encourage: "thumbs_up",
  // plain words
  hi: "wave",
  hello: "wave",
  bye: "wave",
  goodbye: "wave",
  greet: "wave",
  yes: "nod",
  agree: "nod",
  no: "head_shake",
  disagree: "head_shake",
  idk: "shrug",
  dunno: "shrug",
  great: "thumbs_up",
  good_job: "thumbs_up",
  well_done: "thumbs_up",
  haha: "laugh",
  giggle: "laugh",
  hmm: "think",
  thinking: "think",
  your_turn: "point_to_you",
  you: "point_to_you",
  point_at_you: "point_to_you",
  you_try: "point_to_you",
  yay: "celebrate",
  hooray: "celebrate",
  win: "celebrate",
  facepalm: "oops",
  wince: "oops",
  mistake: "oops",
  whoops: "oops",
  clapping: "clap",
  applause: "clap",
  cant_hear: "cup_ear",
  louder: "cup_ear",
  hand_on_chest: "hand_on_heart",
  thank_you: "hand_on_heart",
  thanks: "hand_on_heart",
  nice_to_meet_you: "hand_on_heart",
  phone: "phone_call",
  call: "phone_call",
  point_there: "point_away",
  over_there: "point_away",
  directions: "point_away",
  fold: "fold_arms",
  arms_folded: "fold_arms",
  folded_arms: "fold_arms",
  cross_arms: "fold_arms",
  arms_crossed: "fold_arms",
  // board cues
  present: "present_board",
  check_this_out: "present_board",
  show_board: "present_board",
  look_at_board: "present_board",
  look_here: "present_board",
  point_at_board: "point_board",
  point_word: "point_board",
  point_at_word: "point_board",
  this_word: "point_board",
  tada: "ta_da",
  proud: "ta_da",
  done: "ta_da",
  voila: "ta_da",
  dust_hands: "ta_da",
  // base modes
  idle: "idle_chill",
  chill: "idle_chill",
  talk: "talk_casual",
  speak: "talk_casual",
  speaking: "talk_casual",
  talking: "talk_casual",
  listening: "listen",
  lean_in: "listen",
};

const KNOWN = new Set<string>(CUE_NAMES);

/** "thumbsUp" / "Thumbs-Up" / "thumbs up" → "thumbs_up" */
export function normaliseCueWord(raw: string): string {
  return raw
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

/** Resolve any cue spelling to one of our cue names; null if unknown (the caller ignores it). */
export function resolveCue(raw: string): CueName | null {
  const n = normaliseCueWord(raw);
  if (KNOWN.has(n)) return n as CueName;
  const a = CUE_ALIASES[n] ?? CUE_ALIASES[n.replace(/_/g, "")];
  return a ?? null;
}

export const isOneShot = (c: CueName): c is OneShotCue => (ONE_SHOT_CUES as readonly string[]).includes(c);
