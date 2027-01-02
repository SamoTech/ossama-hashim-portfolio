// Builds all 8 allowlisted SamoTech hub repositories from their latest `main`
// HEAD and assembles the unified static bundle in infra/hub-distribution/dist/
// with strict fail-closed verification (zero Cloudflare secrets required).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validateBuildPlan, validateManifest } from "./orchestrator.mjs";

const STATIC_ASSET_RE = /\.(?:js|mjs|css|woff2|svg|png|jpg|webp|json|webmanifest|xml|zip|ps1)$/i;
const STATIC_ASSET_EXCEPTIONS = [
  /^\/cdn-cgi\//,
  /^\/tools\/kdp-cover-fixer\/api\//,
];

function walkFiles(dir, base = dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, base, out);
    else out.push(relative(base, full).replace(/\\/g, "/"));
  }
  return out;
}

function routeOrFileExists(distDir, urlPath) {
  const rel = urlPath.replace(/^\/+/, "").replace(/\/+$/, "");
  if (!rel) return existsSync(join(distDir, "index.html"));
  const full = join(distDir, rel);
  if (existsSync(full)) {
    const st = statSync(full);
    if (st.isFile()) return true;
    if (st.isDirectory() && existsSync(join(full, "index.html"))) return true;
  }
  if (!rel.endsWith(".html") && existsSync(full + ".html")) return true;
  return false;
}

export function verifyHubDist(distDir, rawMounts = []) {
  const mounts = [...new Set(rawMounts.map((m) => String(m || "").replace(/^\/+|\/+$/g, "")).filter(Boolean))]
    .sort((a, b) => b.length - a.length);

  // 1. Validate dist/_headers rule count (<= 100) and forbid root /* X-Robots-Tag: noindex
  const headersPath = join(distDir, "_headers");
  if (!existsSync(headersPath)) {
    throw new Error("fail-closed: dist/_headers missing");
  }
  const headerLines = readFileSync(headersPath, "utf8").split(/\r?\n/);
  let ruleBlocks = 0;
  let currentPattern = null;
  const rootNoindex = [];
  for (const rawLine of headerLines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    if (/^\s+/.test(rawLine)) {
      if (currentPattern === "/*" && /^x-robots-tag\s*:\s*.*noindex/i.test(trimmed)) {
        rootNoindex.push(trimmed);
      }
    } else {
      currentPattern = trimmed;
      ruleBlocks++;
    }
  }
  if (ruleBlocks > 100) {
    throw new Error(`fail-closed: dist/_headers exceeds Cloudflare Pages 100 rule-block limit (${ruleBlocks} > 100)`);
  }
  if (rootNoindex.length) {
    throw new Error(`fail-closed: dist/_headers contains forbidden root /* noindex (${rootNoindex.join("; ")})`);
  }

  // 2. Scan ALL dist/**/*.html files for missing static assets and unprefixed mounted links
  const allFiles = walkFiles(distDir);
  const htmlFiles = allFiles.filter((f) => f.endsWith(".html"));
  const missingAssets = [];
  const unprefixedMountedLinks = [];

  for (const rel of htmlFiles) {
    const rawHtml = readFileSync(join(distDir, rel), "utf8");
    const sanitized = rawHtml
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/(<script\b[^>]*>)[\s\S]*?(<\/script>)/gi, "$1$2")
      .replace(/(<style\b[^>]*>)[\s\S]*?(<\/style>)/gi, "$1$2");

    const ownerMount = mounts.find((m) => rel.startsWith(`${m}/`)) || null;

    for (const match of sanitized.matchAll(/\b(?:href|src|action)=("|')(\/[^"'<>]*)\1/gi)) {
      const rawUrl = match[2];
      if (!rawUrl || rawUrl.startsWith("//")) continue;
      if (rawUrl.includes("${") || rawUrl.includes("{{") || rawUrl.includes("}}")) continue;
      let cleanPath = rawUrl.split(/[?#]/, 1)[0];
      try {
        cleanPath = decodeURIComponent(cleanPath);
      } catch {
        // Keep raw path if percent-encoding is malformed
      }
      if (!cleanPath || cleanPath === "/") continue;

      if (
        STATIC_ASSET_RE.test(cleanPath) &&
        !STATIC_ASSET_EXCEPTIONS.some((re) => re.test(cleanPath))
      ) {
        const diskPath = join(distDir, cleanPath.replace(/^\/+/, ""));
        if (!existsSync(diskPath) || !statSync(diskPath).isFile()) {
          missingAssets.push(`${rel} -> ${cleanPath}`);
        }
      }

      if (
        ownerMount &&
        cleanPath !== `/${ownerMount}` &&
        !cleanPath.startsWith(`/${ownerMount}/`)
      ) {
        if (
          !routeOrFileExists(distDir, cleanPath) &&
          routeOrFileExists(distDir, `/${ownerMount}${cleanPath}`)
        ) {
          unprefixedMountedLinks.push(`${rel} -> ${cleanPath} (exists at /${ownerMount}${cleanPath})`);
        }
      }
    }
  }

  if (missingAssets.length) {
    throw new Error(
      `fail-closed: ${missingAssets.length} missing root-relative static asset(s) in dist/: ${missingAssets.slice(0, 10).join("; ")}`
    );
  }
  if (unprefixedMountedLinks.length) {
    throw new Error(
      `fail-closed: ${unprefixedMountedLinks.length} unprefixed mounted link(s) in dist/: ${unprefixedMountedLinks.slice(0, 10).join("; ")}`
    );
  }

  return { htmlFilesScanned: htmlFiles.length, ruleBlocks };
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const load = (f) => JSON.parse(readFileSync(join(root, f), "utf8"));

  const manifest = load("releases.json");
  const plan = load("sync/build-plan.json");

  const manifestErrors = validateManifest(manifest);
  const { errors: planErrors, unverified } = validateBuildPlan(manifest, plan);
  if (manifestErrors.length || planErrors.length || unverified.length) {
    throw new Error(
      `fail-closed: invalid manifest/build-plan: ${JSON.stringify({ manifestErrors, planErrors, unverified })}`
    );
  }

  const token = process.env.HUB_SOURCE_TOKEN || "";
  if (!token) {
    throw new Error("HUB_SOURCE_TOKEN is required to clone private SamoTech repositories.");
  }

  const work = join(root, ".hub-src");
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });

  const authHeader = `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${token}`).toString("base64")}`;

  function fetchLatestMain(proj, dest) {
    mkdirSync(dest, { recursive: true });
    const git = (...args) =>
      execFileSync("git", ["-c", `http.extraheader=${authHeader}`, ...args], {
        cwd: dest,
        stdio: ["ignore", "pipe", "pipe"],
      });
    git("init", "-q");
    git("remote", "add", "origin", `https://github.com/${proj.repo}.git`);
    git("fetch", "-q", "--depth", "1", "origin", "main");
    git("checkout", "-q", "FETCH_HEAD");
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: dest, encoding: "utf8" }).trim();
  }

  const local = { projects: [] };
  const builtShas = {};

  for (const proj of manifest.projects) {
    const dest = join(work, proj.name);
    const spec = plan.projects[proj.name];
    console.log(`::group::Build ${proj.name} (${proj.repo})`);
    const sha = fetchLatestMain(proj, dest);
    builtShas[proj.name] = sha;
    console.log(`Checked out ${proj.repo}@${sha.slice(0, 7)}`);

    if (spec.command) {
      const res = spawnSync(spec.command, {
        cwd: dest,
        shell: true,
        stdio: "inherit",
        env: { ...process.env, CI: "true" },
      });
      if (res.status !== 0) {
        throw new Error(`${proj.name}: build command exited with code ${res.status}`);
      }
    }

    const outDir = join(dest, spec.output);
    if (!existsSync(outDir)) {
      throw new Error(`${proj.name}: expected output directory missing: ${spec.output}`);
    }
    local.projects.push({ ...proj, sha, localPath: outDir });
    console.log("::endgroup::");
  }

  const localFile = join(root, "releases.local.json");
  writeFileSync(localFile, JSON.stringify(local, null, 2));

  console.log("::group::Assemble unified static hub dist/");
  const assemble = spawnSync("node", [join(root, "scripts/build.mjs")], {
    stdio: "inherit",
    env: { ...process.env, RELEASES_FILE: localFile },
  });
  console.log("::endgroup::");
  if (assemble.status !== 0) {
    throw new Error(`scripts/build.mjs failed with exit code ${assemble.status}`);
  }

  // Fail-closed production verification gate before publishing hub-dist
  const dist = join(root, "dist");
  const bm = load("build-manifest.json");

  const requiredFiles = [
    "index.html",
    "books/index.html",
    "robots.txt",
    "app-ads.txt",
    "ads.txt",
    "sitemap.xml",
    "sitemap-main.xml",
    "_headers",
    "_redirects",
    "samotech/index.html",
    "apps/mandala-art/index.html",
    "apps/keep-or-cancel/index.html",
    "apps/pricehub/index.html",
    "tools/radio/index.html",
    "tools/policyforge/index.html",
    "tools/repo-registry/index.html",
    "tools/kdp-cover-fixer/index.html",
  ];

  const missingFiles = requiredFiles.filter((f) => !existsSync(join(dist, f)));
  if (missingFiles.length) {
    throw new Error(`fail-closed: missing required assembled files: ${missingFiles.join(", ")}`);
  }

  const failedProjects = bm.projects.filter((p) => p.status !== "OK");
  if (failedProjects.length) {
    throw new Error(`fail-closed: project assembly failures: ${JSON.stringify(failedProjects)}`);
  }

  if (!bm.withinLimits) {
    throw new Error(
      `fail-closed: Cloudflare Pages limits exceeded (totalFiles=${bm.totalFiles}, maxFile=${JSON.stringify(bm.maxFile)})`
    );
  }

  const emptySitemaps = Object.entries(bm.sitemapCounts || {})
    .filter(([, count]) => count <= 0)
    .map(([path]) => path);
  if (emptySitemaps.length) {
    throw new Error(`fail-closed: empty child sitemap(s): ${emptySitemaps.join(", ")}`);
  }

  if ((bm.totalSitemapUrls || 0) < 2500) {
    throw new Error(`fail-closed: totalSitemapUrls too low (${bm.totalSitemapUrls} < 2500)`);
  }

  for (const c of Object.keys(bm.sitemapCounts || {})) {
    const xml = readFileSync(join(dist, c.replace(/^\/+/, "")), "utf8");
    const badLocs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map((m) => m[1])
      .filter((u) => !u.startsWith("https://ossama-hashim.cv/"));
    if (badLocs.length) {
      throw new Error(`fail-closed: non-hub URLs in ${c}: ${badLocs.slice(0, 3).join(", ")} (${badLocs.length} total)`);
    }
  }

  if ((bm.zipBytes || 0) < 10000) {
    throw new Error(`fail-closed: ALL-60-CLAUDE-SKILLS.zip too small (${bm.zipBytes} bytes)`);
  }

  const mounts = [...manifest.projects.map((p) => p.mount).filter(Boolean), "apps/mandala-art"];
  const gateStats = verifyHubDist(dist, mounts);

  // Stamp public provenance file for live auditing
  writeFileSync(
    join(dist, "hub-build-info.json"),
    JSON.stringify(
      {
        generatedAt: bm.generatedAt,
        totalFiles: bm.totalFiles,
        totalSitemapUrls: bm.totalSitemapUrls,
        sitemapCounts: bm.sitemapCounts,
        zipBytes: bm.zipBytes,
        shas: builtShas,
      },
      null,
      2
    ) + "\n"
  );

  console.log(
    `hub-dist verified OK: ${bm.projects.length}/8 projects, ${bm.totalFiles} files, ${bm.totalSitemapUrls} sitemap URLs, ${gateStats.htmlFilesScanned} HTML scanned, ${gateStats.ruleBlocks} _headers blocks`
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
