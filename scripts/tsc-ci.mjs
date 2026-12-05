// Type check for the release workflow (.github/workflows/release.yml).
// `tsc --noEmit` has known errors that come only from the Cloudflare worker types not being generated
// (docs/HANDOFF.md §2: src/lib/env.ts and src/db/client.ts). Those are listed below and reported, not fatal.
// Any error in any other file fails the release. When the worker types are fixed, empty KNOWN.
import { spawnSync } from "node:child_process";

const KNOWN = ["src/lib/env.ts", "src/db/client.ts"];
// The same missing worker types can show up in any file that names a binding type (e.g. audioCache.ts: R2Bucket),
// so these messages are known wherever they appear. Every other error still fails the release.
const WORKER_TYPE = /Cannot find (name|module) '(R2Bucket|D1Database|KVNamespace|Fetcher|ExecutionContext|DurableObjectNamespace|Ai|cloudflare:workers)'/;

const r = spawnSync("pnpm", ["exec", "tsc", "--noEmit", "--pretty", "false"], { encoding: "utf8", shell: process.platform === "win32" });
const out = `${r.stdout ?? ""}${r.stderr ?? ""}`;
if (r.error) {
  console.error(`tsc did not run: ${r.error.message}`);
  process.exit(1);
}

// one error per line: "path/file.ts(12,3): error TS2304: Cannot find name 'D1Database'."
const errors = out.split(/\r?\n/).filter((l) => /\): error TS\d+:/.test(l));
const file = (l) => l.slice(0, l.indexOf("(")).replace(/\\/g, "/");
const isKnown = (l) => KNOWN.includes(file(l)) || WORKER_TYPE.test(l);
const known = errors.filter(isKnown);
const fresh = errors.filter((l) => !isKnown(l));

if (known.length) console.log(`${known.length} known error(s) from the ungenerated worker types (ignored):\n${known.join("\n")}`);
if (fresh.length) {
  console.error(`\n✘ ${fresh.length} new type error(s):\n${fresh.join("\n")}`);
  process.exit(1);
}
if (r.status !== 0 && !errors.length) {
  // tsc failed without any parsable error line (crash, bad tsconfig): show everything and fail
  console.error(out);
  process.exit(1);
}
console.log("✔ tsc: no new type errors");
