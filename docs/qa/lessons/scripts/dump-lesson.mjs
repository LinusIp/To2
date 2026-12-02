// To2-qa lesson review: dumps a lesson JSON as readable text — every step, what is SPOKEN (text/right/wrong/hints/
// feedback) and what is WRITTEN on the board (chalk text), plus asks. Flags spoken digits/symbols and sentence counts.
//   node docs/qa/lessons/scripts/dump-lesson.mjs <id> [...]   (writes docs/qa/lessons/dump/<id>.txt)
import fs from "node:fs";
const sent = (t) => (t.match(/[.!?…]+(\s|$)/g) ?? []).length || 1;
const flag = (t) => {
  const f = [];
  if (/\d/.test(t)) f.push("DIGIT");
  if (/[=+×÷*/<>%²³√π·:−-]\s*\d|\d\s*[=+×÷*/<>%]|[=+×÷*<>%²³√π·]/.test(t)) f.push("SYMBOL");
  if (/\{tutor\}/.test(t)) f.push("{tutor}");
  if (/\b(Ziyo|Lola|Blokbek|Agent|Shox|Sardor|Ravshan|Diyorbek|Shadow)\b/.test(t)) f.push("NAME");
  if (/'/.test(t)) f.push("ASCII'");
  if (sent(t) > 2) f.push(`${sent(t)} SENTENCES`);
  return f.length ? `   ⚑ ${f.join(" ")}` : "";
};
for (const id of process.argv.slice(2)) {
  const s = JSON.parse(fs.readFileSync(`src/data/lessons/${id}.json`, "utf8"));
  const L = [`# ${id} — "${s.title}" (tutor ${s.tutorId ?? "-"}, skills ${JSON.stringify(s.skills ?? [])}, ${s.steps.length} steps)`];
  const chalk = (c) => (c ?? []).map((x) => (x.text ? `${x.op}${x.color ? "/" + x.color : ""}"${x.text}"` : x.op + (x.target ? `→${x.target}` : x.parts ? `(${x.filled}/${x.parts})` : x.min != null ? `(${x.min}..${x.max})` : ""))).join(" · ");
  s.steps.forEach((st, i) => {
    const head = `[${i}] ${st.kind}${st.id ? " " + st.id : ""}${st.emotion ? " emo=" + st.emotion : ""}${st.gesture ? " gest=" + st.gesture : ""}`;
    if (st.kind === "pause") return L.push(`${head} ${st.ms} ms`);
    L.push(head);
    if (st.text) L.push(`   SAY: ${st.text}${flag(st.text)}`);
    if (st.chalk?.length) L.push(`   BOARD: ${chalk(st.chalk)}`);
    if (st.kind === "ask") {
      L.push(`   EXPECT: ${st.expect.kind} = ${st.expect.answer}${st.expect.choices ? "  choices " + JSON.stringify(st.expect.choices) : ""}  mode=${st.answerMode ?? "(default)"}`);
      (st.hints ?? []).forEach((h, k) => L.push(`   HINT${k + 1}: ${h}${flag(h)}`));
      L.push(`   RIGHT: ${st.right}${flag(st.right)}`);
      L.push(`   WRONG: ${st.wrong}${flag(st.wrong)}`);
      for (const d of st.distractors ?? []) L.push(`   DISTRACTOR ${d.answer} [${d.misconception}]: ${d.feedback}${flag(d.feedback)}`);
    }
  });
  fs.writeFileSync(`docs/qa/lessons/dump/${id}.txt`, L.join("\n") + "\n");
  console.log(id, s.steps.length, "steps");
}
