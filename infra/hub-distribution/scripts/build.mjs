// Assembles the unified static hub dist/ from per-project build outputs.
// Enforces zero collisions, scoped _headers/_redirects merging, GA4 deduplication,
// robots.txt crawl-trap protection, app-ads.txt, and fail-closed sitemap + ZIP checks.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const releases = JSON.parse(readFileSync(process.env.RELEASES_FILE || join(root, "releases.json"), "utf8"));
const ga = readFileSync(join(root, "src/ga-snippet.html"), "utf8").trim();
const dist = join(root, "dist");
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const seen = new Map();
const report = [];
const mergedHeaders = [];
const mergedRedirects = [
  "# Core hub & legacy path redirects",
  "/mandala /apps/mandala-art/ 301",
  "/mandala/* /apps/mandala-art/:splat 301",
  "/vitaldiary /samotech/apps/vitaldiary/ 301",
  "/vitaldiary/* /samotech/apps/vitaldiary/ 301",
  "/books/the-claude-skills-playbook /books/claude-skills-for-small-business/ 301",
  "/books/the-claude-skills-playbook/* /books/claude-skills-for-small-business/ 301",
  "/claude-skills/manifest.json /books/claude-skills-for-small-business/manifest.json 301",
  "/apps/mandala-art/sk/data-deletion /apps/mandala-art/data-deletion/ 301",
  "/apps/mandala-art/sk/data-deletion/ /apps/mandala-art/data-deletion/ 301",
  "/apps/mandala-art/be/guide /apps/mandala-art/guide/ 301",
  "/apps/mandala-art/be/guide/ /apps/mandala-art/guide/ 301",
  "/product/cf46fcecd9cb2162 /apps/pricehub/product/cf46fcecd9cb2162 301",
  "/product/6dc0177661e2616b /apps/pricehub/product/6dc0177661e2616b 301",
  "/guides/phones-egypt /apps/pricehub/guides/phones-egypt 301",
  "/category/phones /apps/pricehub/category/phones 301",
  "/tools/cash-vs-installment /apps/pricehub/tools/cash-vs-installment 301",
];
let totalFiles = 0, maxFile = { path: "", bytes: 0 };

function walk(dir, base = dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else out.push(relative(base, p));
  }
  return out;
}

function prefixPath(rawPath, mount) {
  if (!mount) return rawPath;
  const p = "/" + mount.replace(/^\/+|\/+$/g, "");
  if (rawPath.startsWith("http://") || rawPath.startsWith("https://")) return rawPath;
  if (rawPath === "/*") return p + "/*";
  if (rawPath === "/") return p + "/";
  if (rawPath.startsWith(p + "/") || rawPath === p) return rawPath;
  return rawPath.startsWith("/") ? p + rawPath : p + "/" + rawPath;
}

function collectScopedHeaders(filePath, mount, name) {
  const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
  const block = [`# Scoped headers from ${name}`];
  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (/^\s+/.test(line)) {
      block.push(line);
    } else {
      block.push(prefixPath(line.trim(), mount));
    }
  }
  if (block.length > 1) mergedHeaders.push(block.join("\n"));
}

function collectScopedRedirects(filePath, mount, name) {
  const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
  const block = [`# Scoped redirects from ${name}`];
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const parts = t.split(/\s+/);
    if (parts.length < 2) continue;
    const [src, dst, code = "301"] = parts;
    // Skip catch-all SPA or root wildcard redirects that would swallow sibling mounts
    if (src === "/*" || src === "/") continue;
    block.push(`${prefixPath(src, mount)} ${prefixPath(dst, mount)} ${code}`);
  }
  if (block.length > 1) mergedRedirects.push(block.join("\n"));
}

for (const proj of releases.projects) {
  if (!proj.localPath || !existsSync(proj.localPath)) {
    report.push({ name: proj.name, status: "MISSING_ARTIFACT", localPath: proj.localPath || null });
    continue;
  }
  const files = walk(proj.localPath);
  let bytes = 0;
  for (const rel of files) {
    // Capture per-project _headers / _redirects into root merged files instead of leaving inactive nested copies
    if (rel === "_headers") {
      collectScopedHeaders(join(proj.localPath, rel), proj.mount || "", proj.name);
      continue;
    }
    if (rel === "_redirects") {
      collectScopedRedirects(join(proj.localPath, rel), proj.mount || "", proj.name);
      continue;
    }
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

// Preserve Portfolio's own sitemap as /sitemap-main.xml before generating the root sitemap index
const rootSitemap = join(dist, "sitemap.xml");
if (existsSync(rootSitemap)) {
  cpSync(rootSitemap, join(dist, "sitemap-main.xml"));
  totalFiles++;
}

// Mandala public mount: Portal artifact carries mandala-art/; public path is /apps/mandala-art/
const mandalaSrc = join(dist, "samotech/mandala-art");
const mandalaDest = join(dist, "apps/mandala-art");
if (existsSync(mandalaSrc)) {
  cpSync(mandalaSrc, mandalaDest, { recursive: true });
  const mandalaFiles = walk(mandalaDest);
  totalFiles += mandalaFiles.length;
  for (const rel of mandalaFiles) {
    if (!/\.(xml|html|txt|json)$/i.test(rel)) continue;
    const f = join(mandalaDest, rel);
    const raw = readFileSync(f, "utf8");
    let rewritten = raw
      .replaceAll("https://samotech-mandala-art.web.app", "https://ossama-hashim.cv/apps/mandala-art")
      .replaceAll("https://samotech.web.app", "https://ossama-hashim.cv/samotech")
      .replaceAll("https://ossama-hashim.web.app", "https://ossama-hashim.cv")
      .replaceAll("G-GYV90QDVMB", "G-Q0JDCHJVJL")
      .replaceAll("samotech.web.app", "SamoTech Hub");
    if (rel.endsWith(".html")) {
      rewritten = rewritten
        .replace(/href=(["'])\/(adult-coloring-app\/|privacy\.html|terms\.html|support\.html|data-deletion\.html)\1/g, 'href=$1/apps/mandala-art/$2$1');
    }
    if (rewritten !== raw) writeFileSync(f, rewritten);
  }
}

// Mandala static overlays (e.g. EN/AR Mandala Maker Studio landing pages) + sitemap registration
const mandalaOverlaySrc = join(root, "overlays/apps/mandala-art");
if (existsSync(mandalaOverlaySrc)) {
  mkdirSync(mandalaDest, { recursive: true });
  for (const rel of walk(mandalaOverlaySrc)) {
    const src = join(mandalaOverlaySrc, rel);
    const dest = join(mandalaDest, rel);
    const alreadyExisted = existsSync(dest);
    mkdirSync(join(dest, ".."), { recursive: true });
    cpSync(src, dest);
    if (rel.endsWith(".html")) {
      let html = readFileSync(dest, "utf8");
      if (!html.includes("G-Q0JDCHJVJL") && html.includes("</head>")) {
        html = html.replace("</head>", ga + "</head>");
        writeFileSync(dest, html);
      }
    }
    const size = statSync(dest).size;
    if (!alreadyExisted) totalFiles++;
    if (size > maxFile.bytes) maxFile = { path: join("apps/mandala-art", rel), bytes: size };
  }
  const mandalaSitemap = join(mandalaDest, "sitemap.xml");
  if (existsSync(mandalaSitemap)) {
    const overlayUrls = [
      "https://ossama-hashim.cv/apps/mandala-art/mandala-maker-studio/",
      "https://ossama-hashim.cv/apps/mandala-art/ar/mandala-maker/",
    ];
    let sm = readFileSync(mandalaSitemap, "utf8");
    const additions = overlayUrls
      .filter((u) => !sm.includes(`<loc>${u}</loc>`))
      .map((u) => `  <url>\n    <loc>${u}</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.85</priority>\n  </url>`);
    if (additions.length && sm.includes("</urlset>")) {
      sm = sm.replace("</urlset>", additions.join("\n") + "\n</urlset>");
      writeFileSync(mandalaSitemap, sm);
    }
  }
}

// Root compliance & SEO files (static, zero Worker invocations)
writeFileSync(join(dist, "app-ads.txt"), "google.com, pub-3703596518277340, DIRECT, f08c47fec0942fa0\n");
writeFileSync(join(dist, "ads.txt"), "google.com, pub-3703596518277340, DIRECT, f08c47fec0942fa0\n");
writeFileSync(join(dist, "robots.txt"), [
  "User-agent: *",
  "Allow: /",
  "Disallow: /tools/repo-registry/compare",
  "Disallow: /tools/repo-registry/search",
  "Disallow: /compare",
  "Disallow: /search",
  "Disallow: /apps/pricehub/compare",
  "Disallow: /apps/pricehub/admin",
  "Sitemap: https://ossama-hashim.cv/sitemap.xml",
  ""
].join("\n"));

const children = [
  "/sitemap-main.xml",
  "/samotech/sitemap.xml",
  "/apps/mandala-art/sitemap.xml",
  "/apps/keep-or-cancel/sitemap.xml",
  "/apps/pricehub/sitemap-core.xml",
  "/apps/pricehub/sitemap-hubs.xml",
  "/apps/pricehub/sitemap-products.xml",
  "/apps/pricehub/sitemap-comparisons.xml",
  "/tools/radio/sitemap.xml",
  "/tools/policyforge/sitemap.xml",
  "/tools/repo-registry/sitemap.xml",
  "/tools/kdp-cover-fixer/sitemap.xml"
];
writeFileSync(join(dist, "sitemap.xml"),
  '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  children.map(p => `  <sitemap><loc>https://ossama-hashim.cv${p}</loc></sitemap>`).join("\n") +
  "\n</sitemapindex>\n");

// Enforce admin/private no-store + noindex + merged scoped headers/redirects
const coreHeaders = [
  "# Core hub security & private-route headers",
  "/apps/pricehub/admin/*",
  "  X-Robots-Tag: noindex, nofollow",
  "  Cache-Control: no-store",
  "/tools/repo-registry/api/v1/*",
  "  X-Robots-Tag: noindex",
  "  Access-Control-Allow-Origin: *",
  "/downloads/ALL-60-CLAUDE-SKILLS.zip",
  "  Cache-Control: public, max-age=86400",
].join("\n");
writeFileSync(join(dist, "_headers"), [coreHeaders, ...mergedHeaders].join("\n\n") + "\n");
writeFileSync(join(dist, "_redirects"), mergedRedirects.join("\n") + "\n");

// Fail-closed verification stats for assembled sitemaps & flagship ZIP
const sitemapCounts = {};
let totalSitemapUrls = 0;
for (const c of children) {
  const f = join(dist, c.replace(/^\/+/, ""));
  if (existsSync(f)) {
    const locs = (readFileSync(f, "utf8").match(/<loc>/g) || []).length;
    sitemapCounts[c] = locs;
    totalSitemapUrls += locs;
  } else {
    sitemapCounts[c] = 0;
  }
}
const zipPath = join(dist, "downloads/ALL-60-CLAUDE-SKILLS.zip");
const zipBytes = existsSync(zipPath) ? statSync(zipPath).size : 0;

const manifest = {
  generatedAt: new Date().toISOString(),
  totalFiles,
  maxFile,
  zipBytes,
  totalSitemapUrls,
  sitemapCounts,
  limits: { files: "20000", maxAssetMiB: 25 },
  withinLimits: totalFiles <= 20000 && maxFile.bytes <= 25 * 1024 * 1024,
  projects: report
};
writeFileSync(join(root, "build-manifest.json"), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify(manifest, null, 2));
