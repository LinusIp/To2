// Dumps every ask in src/data/lessons/*.json (text, expected answer, choices, distractors) for a manual recompute.
import fs from "node:fs"; import path from "node:path";
const D = "src/data/lessons";
for (const f of fs.readdirSync(D).filter((f) => f.endsWith(".json"))) {
  const s = JSON.parse(fs.readFileSync(path.join(D, f), "utf8"));
  console.log(`\n## ${f}  (${s.title}, tutor ${s.tutorId})`);
  s.steps.forEach((st, i) => {
    if (st.kind === "ask") {
      console.log(`- [${i}] ${st.id}: "${st.text}"  mode=${st.answerMode ?? ""}  expect=${st.expect.kind}:${st.expect.answer}  choices=${JSON.stringify(st.expect.choices ?? null)}`);
      for (const d of st.distractors ?? []) console.log(`    distractor ${d.answer} (${d.misconception}): ${d.feedback}`);
      const prev = s.steps.slice(Math.max(0, i - 3), i).map((p) => (p.chalk ?? []).filter((c) => c.text).map((c) => c.text).join(" | ")).filter(Boolean);
      if (prev.length) console.log(`    board before: ${prev.join(" || ")}`);
    }
  });
}
