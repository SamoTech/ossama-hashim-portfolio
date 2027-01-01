// Assemble dist/ from per-project artifact dirs listed in releases.json
// (localPath for local staging; CI replaces with pinned-SHA build outputs).
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
// RELEASES_FILE lets sync/orchestrator.mjs inject localPath artifact dirs
// without editing the pinned releases.json.
const releases = JSON.parse(readFileSync(process.env.RELEASES_FILE || join(root, "releases.json"), "utf8"));
const ga = readFileSync(join(root, "src/ga-snippet.html"), "utf8").trim();
const dist = join(root, "dist");
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const seen = new Map();
const report = [];
let totalFiles = 0, maxFile = { path: "", bytes: 0 };

function walk(dir, base = dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else out.push(relative(base, p));
  }
  return out;
}

for (const proj of releases.projects) {
  if (!proj.localPath || !existsSync(proj.localPath)) {
    report.push({ name: proj.name, status: "MISSING_ARTIFACT", localPath: proj.localPath || null });
    continue;
  }
  const files = walk(proj.localPath);
  let bytes = 0;
  for (const rel of files) {
    const destRel = proj.mount ? join(proj.mount, rel) : rel;
    if (seen.has(destRel)) throw new Error(`collision ${destRel}: ${seen.get(destRel)} vs ${proj.name}`);
    seen.set(destRel, proj.name);
    const src = join(proj.localPath, rel);
    const dest = join(dist, destRel);
    mkdirSync(join(dest, ".."), { recursive: true });
    cpSync(src, dest);
    const size = statSync(dest).size;
    bytes += size; totalFiles++;
    if (size > maxFile.bytes) maxFile = { path: destRel, bytes: size };
    // Inject unified GA once into public HTML (Radio/KDP load via analytics.js)
    if (rel.endsWith(".html") && proj.injectGa) {
      let html = readFileSync(dest, "utf8");
      const isPrivate = /\/(admin|merchant|invite)(\/|$)/.test("/" + destRel);
      if (!isPrivate && !html.includes("G-Q0JDCHJVJL") && html.includes("</head>")) {
        html = html.replace("</head>", ga + "</head>");
        writeFileSync(dest, html);
      }
    }
  }
  report.push({ name: proj.name, status: "OK", mount: proj.mount || "/", files: files.length, bytes, sha: proj.sha || null });
}

// Mandala public mount: Portal artifact carries mandala-art/; public path is /apps/mandala-art/
const mandalaSrc = join(dist, "samotech/mandala-art");
if (existsSync(mandalaSrc)) {
  cpSync(mandalaSrc, join(dist, "apps/mandala-art"), { recursive: true });
  totalFiles += walk(mandalaSrc).length;
}

// Root robots + sitemap index (static, replaces Worker generation)
writeFileSync(join(dist, "robots.txt"),
  "User-agent: *\nAllow: /\nSitemap: https://ossama-hashim.cv/sitemap.xml\n");
const children = ["/sitemap-main.xml","/samotech/sitemap.xml","/apps/mandala-art/sitemap.xml",
  "/apps/keep-or-cancel/sitemap.xml","/apps/pricehub/sitemap-core.xml","/apps/pricehub/sitemap-hubs.xml",
  "/apps/pricehub/sitemap-products.xml","/apps/pricehub/sitemap-comparisons.xml","/tools/radio/sitemap.xml",
  "/tools/policyforge/sitemap.xml","/tools/repo-registry/sitemap.xml","/tools/kdp-cover-fixer/sitemap.xml"];
writeFileSync(join(dist, "sitemap.xml"),
  '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  children.map(p => `  <sitemap><loc>https://ossama-hashim.cv${p}</loc></sitemap>`).join("\n") +
  "\n</sitemapindex>\n");

const manifest = { generatedAt: new Date().toISOString(), totalFiles, maxFile,
  limits: { files: "20000", maxAssetMiB: 25 },
  withinLimits: totalFiles <= 20000 && maxFile.bytes <= 25 * 1024 * 1024, projects: report };
writeFileSync(join(root, "build-manifest.json"), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify(manifest, null, 2));
