// Build the exact /api/tts URLs warm-lessons.mjs would warm (lessonWarmLines + ttsUrl), no network.
import { createRequire } from "node:module";
const { build } = createRequire("/home/user/To2/package.json")("esbuild");
import path from "node:path";
const root = "/home/user/To2", out = process.argv[2];
await build({ stdin: { contents: `export { LESSON_SCRIPTS } from "@/data/lessons"; export { lessonWarmLines } from "@/lib/ai/warmLines"; export { ttsUrl } from "@/lib/audio/player";`, resolveDir: root, loader: "ts" },
  bundle: true, format: "esm", platform: "node", outfile: out + "/b.mjs", alias: { "@": path.join(root, "src") }, logLevel: "silent" });
const { LESSON_SCRIPTS, lessonWarmLines, ttsUrl } = await import(out + "/b.mjs");
const res = {};
for (const v of ["ziyo", "lola", "blokbek"]) for (const id of ["nat-place-value", "fiz-masofa-vaqt", "en-alphabet"])
  res[v + "|" + id] = lessonWarmLines(LESSON_SCRIPTS[id], v).map((l) => ttsUrl(l.text, v, { emotion: l.emotion, keep: true }));
console.log(JSON.stringify(res));
