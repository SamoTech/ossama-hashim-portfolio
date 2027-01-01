// Hub staging sync orchestrator — STAGING ONLY, $0, no production path exists here.
// Source of truth: ../releases.json (pinned 40-hex SHAs). This tool never bumps
// a pin, never deploys unpinned code, and refuses any target except the
// samotech-hub-staging Pages project on the preview branch "staging".
// Secrets are read from env only (GitHub Actions secrets) and never printed:
//   CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID  (deploy; placeholder until set)
//   HUB_SOURCE_TOKEN                             (optional; private source repos)
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const STAGING_PROJECT = "samotech-hub-staging";
export const STAGING_BRANCH = "staging"; // Pages preview branch, never production
const SHA_RE = /^[0-9a-f]{40}$/;
const REPO_RE = /^SamoTech\/[A-Za-z0-9_.-]+$/; // allowlist: own org only
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function assertStagingTarget(project = STAGING_PROJECT, branch = STAGING_BRANCH) {
  if (project !== STAGING_PROJECT) throw new Error(`refusing non-staging project: ${project}`);
  if (branch !== STAGING_BRANCH) throw new Error(`refusing non-preview branch: ${branch}`);
  return true;
}

export function validateManifest(manifest) {
  const errors = [];
  if (!Array.isArray(manifest?.projects) || !manifest.projects.length) errors.push("projects[] missing/empty");
  const names = new Set(), mounts = new Set();
  for (const p of manifest?.projects ?? []) {
    if (!p.name || names.has(p.name)) errors.push(`duplicate/missing name: ${p.name}`);
    names.add(p.name);
    if (!REPO_RE.test(p.repo ?? "")) errors.push(`${p.name}: repo not allowlisted: ${p.repo}`);
    if (!SHA_RE.test(p.sha ?? "")) errors.push(`${p.name}: sha not pinned 40-hex: ${p.sha}`);
    const mount = p.mount ?? "";
    if (mount.startsWith("/") || mount.includes("..")) errors.push(`${p.name}: unsafe mount ${mount}`);
    if (mounts.has(mount)) errors.push(`duplicate mount: ${mount || "/"}`);
    mounts.add(mount);
  }
  if (!mounts.has("")) errors.push("no root (mount=\"\") project");
  return errors;
}

export function validateBuildPlan(manifest, plan) {
  const errors = [], unverified = [];
  for (const p of manifest.projects) {
    const b = plan.projects?.[p.name];
    if (!b) { errors.push(`${p.name}: no build-plan entry`); continue; }
    if (b.verified !== true || !b.output) unverified.push(p.name);
    if (b.output && (b.output.startsWith("/") || b.output.includes("..")))
      errors.push(`${p.name}: unsafe output ${b.output}`);
  }
  return { errors, unverified };
}

export function planProjects(manifest, plan, candidate = {}) {
  // A repository_dispatch candidate is advisory: it can only confirm the pin.
  // A different SHA means "pin-update PR needed" — never deploy it directly.
  return manifest.projects.map((p) => ({
    name: p.name, repo: p.repo, sha: p.sha, mount: p.mount || "/",
    build: plan.projects[p.name]?.command ?? null,
    output: plan.projects[p.name]?.output ?? null,
    verified: plan.projects[p.name]?.verified === true,
    candidate: candidate.project === p.name
      ? (candidate.sha === p.sha ? "matches-pin" : "differs-from-pin: pin-update PR required")
      : null,
  }));
}

const load = (f) => JSON.parse(readFileSync(join(root, f), "utf8"));
function loadAll() {
  const manifest = load("releases.json"), plan = load("sync/build-plan.json");
  const errors = [...validateManifest(manifest), ...validateBuildPlan(manifest, plan).errors];
  if (errors.length) throw new Error("invalid manifest/build-plan:\n- " + errors.join("\n- "));
  return { manifest, plan };
}

async function drift(manifest) {
  const token = process.env.HUB_SOURCE_TOKEN || process.env.GITHUB_TOKEN || "";
  const rows = [];
  for (const p of manifest.projects) {
    try {
      const r = await fetch(`https://api.github.com/repos/${p.repo}/commits/main`, {
        headers: { accept: "application/vnd.github+json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const head = (await r.json()).sha;
      rows.push({ name: p.name, pin: p.sha, mainHead: head, drift: head !== p.sha });
    } catch (e) { rows.push({ name: p.name, pin: p.sha, mainHead: null, drift: null, error: String(e.message) }); }
  }
  return rows; // drift is a report, not an auto-bump and not a failure
}

function fetchPinned(p, dest) {
  mkdirSync(dest, { recursive: true });
  const token = process.env.HUB_SOURCE_TOKEN || "";
  const auth = token ? ["-c", `http.extraheader=AUTHORIZATION: basic ${Buffer.from(`x-access-token:${token}`).toString("base64")}`] : [];
  const git = (...a) => execFileSync("git", [...auth, ...a], { cwd: dest, stdio: ["ignore", "pipe", "pipe"] });
  git("init", "-q"); git("remote", "add", "origin", `https://github.com/${p.repo}.git`);
  git("fetch", "-q", "--depth", "1", "origin", p.sha); git("checkout", "-q", "FETCH_HEAD");
  const got = execFileSync("git", ["rev-parse", "HEAD"], { cwd: dest, encoding: "utf8" }).trim();
  if (got !== p.sha) throw new Error(`${p.name}: fetched ${got}, pin is ${p.sha}`);
}

function build(manifest, plan) {
  const { unverified } = validateBuildPlan(manifest, plan);
  if (unverified.length)
    throw new Error(`fail-closed: build output unverified for [${unverified.join(", ")}] — confirm each output dir in sync/build-plan.json (verified:true) before a full staging build`);
  const work = join(root, ".hub-src");
  const local = { projects: [] };
  for (const p of manifest.projects) {
    const dest = join(work, p.name), b = plan.projects[p.name];
    console.log(`::group::${p.name} @ ${p.sha}`); fetchPinned(p, dest);
    if (b.command) {
      const r = spawnSync(b.command, { cwd: dest, shell: true, stdio: "inherit", env: process.env });
      if (r.status !== 0) throw new Error(`${p.name}: build failed (${r.status})`);
    }
    const out = join(dest, b.output);
    if (!existsSync(out)) throw new Error(`${p.name}: output missing: ${b.output}`);
    local.projects.push({ ...p, localPath: out }); console.log("::endgroup::");
  }
  const localFile = join(root, "releases.local.json");
  writeFileSync(localFile, JSON.stringify(local, null, 2));
  const r = spawnSync("node", [join(root, "scripts/build.mjs")],
    { stdio: "inherit", env: { ...process.env, RELEASES_FILE: localFile } });
  if (r.status !== 0) throw new Error("assembly (scripts/build.mjs) failed");
  const dist = join(root, "dist"), bm = load("build-manifest.json");
  if (!existsSync(join(dist, "index.html"))) throw new Error("dist/index.html missing");
  if (!bm.withinLimits || bm.projects.some((x) => x.status !== "OK"))
    throw new Error("build-manifest limits/status check failed: " + JSON.stringify(bm.projects));
  // Staging must never be indexed (append; portfolio _headers may already exist).
  appendFileSync(join(dist, "_headers"), "\n/*\n  X-Robots-Tag: noindex, nofollow\n");
  console.log(JSON.stringify({ dist, totalFiles: bm.totalFiles, withinLimits: bm.withinLimits }, null, 2));
}

function deploy(mode) {
  assertStagingTarget();
  const cmd = ["--yes", "wrangler@4", "pages", "deploy", join(root, "dist"),
    `--project-name=${STAGING_PROJECT}`, `--branch=${STAGING_BRANCH}`, "--commit-dirty=true"];
  if (mode !== "deploy-staging") { console.log(`dry-run: npx ${cmd.join(" ")} (no upload)`); return; }
  const missing = ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"].filter((k) => !process.env[k]);
  if (missing.length)
    throw new Error(`staging deploy blocked: secret placeholder(s) not set: ${missing.join(", ")} — add them as GitHub Actions secrets (environment: hub-staging), scoped to Pages Edit on ${STAGING_PROJECT} only. Nothing was deployed.`);
  if (!existsSync(join(root, "dist/index.html"))) throw new Error("dist/ not built — run build first");
  // Wrangler performs the Cloudflare Pages Direct Upload via the API token above.
  const r = spawnSync("npx", cmd, { stdio: "inherit", env: process.env });
  if (r.status !== 0) throw new Error(`wrangler pages deploy failed (${r.status})`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2);
  const mode = (rest.find((a) => a.startsWith("--mode=")) || "--mode=dry-run").split("=")[1];
  if (!["dry-run", "deploy-staging"].includes(mode)) { console.error(`bad --mode=${mode}`); process.exit(2); }
  try {
    const { manifest, plan } = loadAll();
    if (cmd === "validate") console.log(JSON.stringify({ ok: true, projects: manifest.projects.length, ...validateBuildPlan(manifest, plan) }, null, 2));
    else if (cmd === "plan") console.log(JSON.stringify(planProjects(manifest, plan,
      { project: process.env.HUB_DISPATCH_PROJECT || "", sha: process.env.HUB_DISPATCH_SHA || "" }), null, 2));
    else if (cmd === "drift") console.log(JSON.stringify(await drift(manifest), null, 2));
    else if (cmd === "build") build(manifest, plan);
    else if (cmd === "deploy") deploy(mode);
    else { console.error("usage: orchestrator.mjs validate|plan|drift|build|deploy [--mode=dry-run|deploy-staging]"); process.exit(2); }
  } catch (e) { console.error(String(e.message)); process.exit(1); }
}
