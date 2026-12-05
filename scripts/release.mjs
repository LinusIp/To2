// The ONE way to deploy To2 (one deployer — see docs/HANDOFF.md §2 "Release process").
//
// Default: GitHub builds and deploys (.github/workflows/release.yml). Nothing heavy runs on this laptop.
//   node scripts/release.mjs              fast-forward check → git push origin HEAD:main → start the Release
//                                         workflow for HEAD → wait for it → check /version
//   node scripts/release.mjs --no-push    deploy what origin/main already is (HEAD must equal origin/main)
//   node scripts/release.mjs --dry-run    push, then run the workflow without deploying (install, tsc, tests, build, wrangler --dry-run)
//   node scripts/release.mjs --ci-only    don't push and don't require HEAD == origin/main; just release origin/main as it is
//
// Emergency only (GitHub Actions down, secrets missing): the old laptop path.
//   node scripts/release.mjs --local      pull --rebase → clean checkout → install → tests → push → build → deploy → verify /version
//   node scripts/release.mjs --local --no-push
//   It builds from a clean temporary checkout of HEAD (git worktree), so production is exactly a commit, and uses this
//   machine's `wrangler login`. It is heavy (install + build): the laptop overheats, so avoid it.
//
// The CI path needs `gh` logged in (`gh auth status`) with access to the repo, and the repo secrets
// CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID (docs/HANDOFF.md §2).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PROD = JSON.parse(fs.readFileSync(new URL("../production.json", import.meta.url), "utf8")).url.replace(/\/$/, "");
const WORKFLOW = "release.yml";
const args = new Set(process.argv.slice(2));
const KNOWN = new Set(["--local", "--no-push", "--dry-run", "--ci-only"]);
const unknown = [...args].filter((a) => !KNOWN.has(a));
if (unknown.length) {
  // never start a release on a typo or `--help`
  console.error(`unknown option(s): ${unknown.join(" ")}\nusage: node scripts/release.mjs [--dry-run] [--no-push | --ci-only] | --local [--no-push]   (see the header of this file)`);
  process.exit(2);
}
const t0 = Date.now();
const step = (m) => console.log(`\n▶ ${m}  (+${((Date.now() - t0) / 1000).toFixed(0)} s)`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function run(cmd, a, opts = {}) {
  const r = spawnSync(cmd, a, { stdio: opts.capture ? ["ignore", "pipe", "pipe"] : "inherit", shell: process.platform === "win32", cwd: opts.cwd, encoding: "utf8" });
  if (r.status !== 0 && !opts.allowFail) {
    if (opts.capture) process.stderr.write((r.stdout ?? "") + (r.stderr ?? ""));
    throw new Error(`${cmd} ${a.join(" ")} failed (exit ${r.status})`);
  }
  return opts.allowFail && opts.capture ? { status: r.status, out: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim() } : (r.stdout ?? "").trim();
}
const git = (...a) => run("git", a, { capture: true });

/** Poll production /version until it shows `head` (null = no check of the commit, just print it). */
async function verifyVersion(head, tries = 20) {
  step(`verify ${PROD}/version`);
  let live = null;
  for (let i = 0; i < tries; i++) {
    try {
      live = await (await fetch(`${PROD}/version`, { cache: "no-store" })).json();
      if (live.commit === head) break;
    } catch {
      /* not up yet */
    }
    await sleep(3000);
  }
  if (!live || live.commit !== head) throw new Error(`production shows ${live?.commit?.slice(0, 7) ?? "nothing"}, expected ${head.slice(0, 7)}`);
  if (live.dirty) throw new Error("production build is marked dirty — it was not built from a clean checkout");
  console.log(`\n✔ live: ${live.short} (built ${live.builtAt}) — ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

// ─── default: GitHub Actions builds and deploys ──────────────────────────────────────────────────
async function releaseCi() {
  const dryRun = args.has("--dry-run");
  const ciOnly = args.has("--ci-only");
  const push = !args.has("--no-push") && !ciOnly;

  step("gh is logged in");
  const auth = run("gh", ["auth", "status"], { capture: true, allowFail: true });
  if (auth.status !== 0) throw new Error("gh is not logged in — run `gh auth login` (or use --local for an emergency release)");

  step("fast-forward check against origin/main");
  run("git", ["fetch", "origin", "main"], { capture: true });
  const remote = git("rev-parse", "origin/main");
  let head;
  if (ciOnly) {
    head = remote;
    console.log("releasing origin/main as it is:", head.slice(0, 7), "—", git("log", "-1", "--format=%s", head));
  } else {
    head = git("rev-parse", "HEAD");
    console.log("HEAD", head.slice(0, 7), "—", git("log", "-1", "--format=%s"));
    const ff = run("git", ["merge-base", "--is-ancestor", "origin/main", "HEAD"], { capture: true, allowFail: true });
    if (ff.status !== 0) throw new Error(`origin/main (${remote.slice(0, 7)}) is not an ancestor of HEAD — run \`git merge origin/main\` first, re-test, then release`);
    if (git("status", "--porcelain", "--untracked-files=no")) console.log("note: uncommitted changes in this folder are NOT released (only the commit is)");
    if (!push && head !== remote) throw new Error(`--no-push: HEAD ${head.slice(0, 7)} is not origin/main ${remote.slice(0, 7)} — push first or drop --no-push`);
  }

  if (push && head !== remote) {
    step("git push origin HEAD:main");
    run("git", ["push", "origin", "HEAD:main"]);
  } else {
    console.log("origin/main is already", head.slice(0, 7), "— nothing to push");
  }

  step(`start the Release workflow for ${head.slice(0, 7)}${dryRun ? " (dry run: nothing is deployed)" : ""}`);
  const startedAt = Date.now();
  const dispatch = run("gh", ["workflow", "run", WORKFLOW, "--ref", "main", "-f", `expected_sha=${head}`, "-f", `dry_run=${dryRun}`], { capture: true, allowFail: true });
  if (dispatch.status !== 0) {
    process.stderr.write(dispatch.out + "\n");
    throw new Error(`could not start ${WORKFLOW} — is it on main yet? (emergency: node scripts/release.mjs --local)`);
  }
  // recent gh prints the new run's URL; otherwise find the run by commit + start time
  let runId = dispatch.out.match(/\/actions\/runs\/(\d+)/)?.[1];
  for (let i = 0; !runId && i < 30; i++) {
    await sleep(3000);
    const list = run("gh", ["run", "list", "--workflow", WORKFLOW, "--branch", "main", "--event", "workflow_dispatch", "--limit", "10", "--json", "databaseId,headSha,createdAt"], { capture: true, allowFail: true });
    if (list.status !== 0) continue;
    const runs = JSON.parse(list.out || "[]");
    runId = runs.find((r) => r.headSha === head && Date.parse(r.createdAt) >= startedAt - 60_000)?.databaseId;
  }
  if (!runId) throw new Error(`started ${WORKFLOW} but could not find its run — check \`gh run list --workflow ${WORKFLOW}\``);
  console.log(`run ${runId}: ${run("gh", ["run", "view", String(runId), "--json", "url", "--jq", ".url"], { capture: true, allowFail: true }).out ?? ""}`);

  step("wait for the workflow (install → tsc → tests → build → deploy → /version)");
  const watch = spawnSync("gh", ["run", "watch", String(runId), "--exit-status", "--interval", "20", "--compact"], { stdio: "inherit", shell: process.platform === "win32" });
  if (watch.status !== 0) {
    run("gh", ["run", "view", String(runId), "--log-failed"], { allowFail: true });
    throw new Error(`workflow run ${runId} failed — see the log above or \`gh run view ${runId} --log-failed\``);
  }

  if (dryRun) {
    console.log(`\n✔ dry run passed for ${head.slice(0, 7)} — nothing was deployed (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    return;
  }
  // the workflow already waited for /version; one cheap check from here too
  await verifyVersion(head, 5);
}

// ─── --local: the old laptop path (emergency only) ───────────────────────────────────────────────
async function releaseLocal() {
  let wt = "";
  try {
    step("git pull --rebase (autostash keeps uncommitted work in this folder)");
    run("git", ["pull", "--rebase", "--autostash", "origin", "main"]);
    const head = git("rev-parse", "HEAD");
    console.log("HEAD", head.slice(0, 7), "—", git("log", "-1", "--format=%s"));

    step("clean checkout of HEAD");
    wt = fs.mkdtempSync(path.join(os.tmpdir(), "to2-release-"));
    run("git", ["worktree", "add", "--detach", wt, head], { capture: true });
    // sharp ships prebuilt binaries; its (unapproved) install hook is not needed
    run("pnpm", ["install", "--frozen-lockfile", "--prefer-offline", "--reporter=silent", "--config.strict-dep-builds=false"], { cwd: wt });

    step("tests");
    run("pnpm", ["vitest", "run"], { cwd: wt });

    if (!args.has("--no-push")) {
      step("git push");
      run("git", ["push", "origin", "HEAD:main"]);
    }

    step("build");
    run("pnpm", ["build"], { cwd: wt, capture: true });

    step("deploy");
    run("node", ["scripts/deploy.mjs"], { cwd: wt });

    await verifyVersion(head);
  } finally {
    if (wt) {
      spawnSync("git", ["worktree", "remove", "--force", wt], { stdio: "ignore", shell: process.platform === "win32" });
      fs.rmSync(wt, { recursive: true, force: true });
    }
  }
}

try {
  if (args.has("--local")) {
    console.log("⚠ --local: building and deploying on this machine (emergency path; the laptop overheats)");
    await releaseLocal();
  } else {
    await releaseCi();
  }
} catch (e) {
  console.error(`\n✘ release failed: ${e.message}`);
  process.exitCode = 1;
}
