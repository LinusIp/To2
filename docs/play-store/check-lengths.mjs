// Counts the Play listing fields in docs/play-store/listing.md (title ≤ 30, short ≤ 80, full ≤ 4000 characters).
// Run: node docs/play-store/check-lengths.mjs   (exit 1 if a field is too long)
import { readFileSync } from "node:fs";

const md = readFileSync(new URL("./listing.md", import.meta.url), "utf8");
const LIMITS = { "Title (≤30)": 30, "Short description (≤80)": 80, "Full description": 4000 };
let bad = 0;
for (const section of md.split(/^## /m).slice(1)) {
  const lang = section.split("\n")[0].trim();
  for (const [label, max] of Object.entries(LIMITS)) {
    const m = section.match(new RegExp(`\\*\\*${label.replace(/[()≤]/g, "\\$&")}\\*\\*\\s*\\n\`\`\`\\n([\\s\\S]*?)\\n\`\`\``));
    if (!m) continue;
    const n = [...m[1]].length; // code points, as Play counts them
    const ok = n <= max;
    if (!ok) bad++;
    console.log(`${ok ? "ok " : "TOO LONG"}  ${lang.padEnd(22)} ${label.padEnd(24)} ${n}/${max}`);
  }
}
process.exit(bad ? 1 : 0);
