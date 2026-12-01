// GET /api/games?game=tower|speed&skills=a,b,c → 4-choice questions from the course question banks
// (no LLM, no VoiceLab). Unknown skill ids are dropped; none left → the learner's grade-5 basics.
import { pickQuestions, type Bank } from "@/lib/games/questions";
import { GENERATORS } from "@/data/problems";
import { PHYSICS_BANK } from "@/data/questions.fizika";
import { EN_GENERATORS } from "@/config/courses/english/practice";
import { TOWER_QUESTIONS } from "@/lib/games/scoring";
import { getSkill } from "@/data/skills";
import { json, rateLimit, userIdFor } from "@/lib/server/session";
import { getUser } from "@/lib/server/repo";
import { capForRace, raceBank } from "@/lib/games/raceBank";

/** the tower shows the question big above 4 tiles: prefer ones that fit 2 lines (long word problems still come
 * back if a skill has nothing shorter, since maxLen is a preference). To2-qa final, 1 Dec. */
const TOWER_MAX_LEN = 56;
const FALLBACK = ["nat-add-sub", "nat-mul", "frac-add-like"];
/** every course's question bank: maths generators + Fizika questions + English generators */
const BANK: Bank = { ...GENERATORS, ...(PHYSICS_BANK as Bank), ...EN_GENERATORS };

export async function GET(req: Request) {
  const url = new URL(req.url);
  const game = url.searchParams.get("game") === "speed" ? "speed" : "tower";
  const ids = (url.searchParams.get("skills") ?? "").split(",").map((s) => s.trim()).filter((s) => !!getSkill(s)).slice(0, 8);
  const userId = await userIdFor(req);
  const uid = userId ?? req.headers.get("cf-connecting-ip") ?? "anon";
  if (!(await rateLimit(`games:${uid}`, 60))) return json({ error: "Biroz kuting" }, { status: 429 });
  const skillIds = ids.length ? ids : FALLBACK;
  let questions;
  if (game === "speed") {
    // Tezkor hisob is a timed MENTAL race: natural-number skills use the race bank (times table for the grade), and
    // anything else too big to do in your head is dropped (To2-qa #20)
    const grade = (await getUser(userId))?.grade ?? 5;
    questions = capForRace(pickQuestions({ skillIds, n: 48, maxLen: 28, bank: { ...BANK, ...raceBank(grade) } }), grade).slice(0, 40);
  } else questions = pickQuestions({ skillIds, n: TOWER_QUESTIONS, maxLen: TOWER_MAX_LEN, bank: BANK });
  return json({ game, skillIds, questions });
}
