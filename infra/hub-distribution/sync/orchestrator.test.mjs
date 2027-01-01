import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { assertStagingTarget, planProjects, validateBuildPlan, validateManifest } from "./orchestrator.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(root, "releases.json"), "utf8"));
const plan = JSON.parse(readFileSync(join(root, "sync/build-plan.json"), "utf8"));

test("real manifest is valid: allowlisted repos, pinned 40-hex SHAs, unique mounts", () => {
  assert.deepEqual(validateManifest(manifest), []);
  assert.equal(manifest.projects.length, 8);
});
test("unpinned / foreign / duplicate entries are rejected", () => {
  const bad = structuredClone(manifest);
  bad.projects[0].sha = "main"; bad.projects[1].repo = "evil/repo"; bad.projects[2].mount = bad.projects[1].mount;
  const errs = validateManifest(bad).join(" ");
  assert.match(errs, /not pinned/); assert.match(errs, /not allowlisted/); assert.match(errs, /duplicate mount/);
});
test("staging target guard refuses production", () => {
  assert.equal(assertStagingTarget(), true);
  assert.throws(() => assertStagingTarget("ossama-hashim-portfolio", "staging"), /non-staging/);
  assert.throws(() => assertStagingTarget("samotech-hub-staging", "main"), /non-preview/);
});
test("dispatch candidate never overrides the pin", () => {
  const rows = planProjects(manifest, plan, { project: "keep", sha: "0".repeat(40) });
  assert.match(rows.find((r) => r.name === "keep").candidate, /pin-update PR required/);
  const ok = planProjects(manifest, plan, { project: "keep", sha: manifest.projects.find((p) => p.name === "keep").sha });
  assert.equal(ok.find((r) => r.name === "keep").candidate, "matches-pin");
});
test("build-plan covers every project; unverified outputs are named, not hidden", () => {
  const { errors, unverified } = validateBuildPlan(manifest, plan);
  assert.deepEqual(errors, []);
  assert.equal(unverified.length, 0, "expected all 8 projects in build-plan.json to be verified");
  const fake = structuredClone(plan); fake.projects.kdp.verified = false;
  assert.deepEqual(validateBuildPlan(manifest, fake).unverified, ["kdp"]);
});
