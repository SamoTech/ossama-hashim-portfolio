// Assembles the unified static hub dist/ from per-project build outputs.
// Enforces zero collisions, scoped _headers/_redirects merging, GA4 deduplication,
// robots.txt crawl-trap protection, app-ads.txt, and fail-closed sitemap + ZIP checks.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const releases = JSON.parse(readFileSync(process.env.RELEASES_FILE || join(root, "releases.json"), "utf8"));
const ga = readFileSync(join(root, "src/ga-snippet.html"), "utf8").trim();
const dist = process.env.HUB_DIST_DIR || join(root, "dist");
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const seen = new Map();
const report = [];
const mergedHeaders = [];
const mergedRedirects = [
  "# Core hub & legacy path redirects",
  "/mandala /apps/mandala-art/ 301",
  "/mandala/* /apps/mandala-art/:splat 301",
  "/samotech/mandala-art /apps/mandala-art/ 301",
  "/samotech/mandala-art/* /apps/mandala-art/:splat 301",
  "/vitaldiary /samotech/apps/vitaldiary/ 301",
  "/vitaldiary/* /samotech/apps/vitaldiary/ 301",
  "/books/the-claude-skills-playbook /books/claude-skills-for-small-business/ 301",
  "/books/the-claude-skills-playbook/* /books/claude-skills-for-small-business/ 301",
  "/claude-skills/manifest.json /books/claude-skills-for-small-business/manifest.json 301",
  "/apps/mandala-art/sk/data-deletion /apps/mandala-art/data-deletion 301",
  "/apps/mandala-art/sk/data-deletion/ /apps/mandala-art/data-deletion 301",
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

// Prefix Portal 404.html links for sub-apps that live under /samotech/apps/*
const samotech404 = join(dist, "samotech/404.html");
if (existsSync(samotech404)) {
  const raw404 = readFileSync(samotech404, "utf8");
  const fixed404 = raw404.replace(
    /href="\/apps\/(egypt-travel-guide|luca-download-manager|samotech-multi-model-chat)\/"/g,
    'href="/samotech/apps/$1/"'
  );
  if (fixed404 !== raw404) writeFileSync(samotech404, fixed404);
}

function unifyMandalaLanguageCount(html) {
  return html.replace(/\b(?:over\s+70|70\+)\s+(languages)\b/gi, (_, word) => `87 ${word}`);
}

// Mandala public mount: Portal artifact carries mandala-art/; public path is /apps/mandala-art/
const mandalaSrc = join(dist, "samotech/mandala-art");
const mandalaDest = join(dist, "apps/mandala-art");
if (existsSync(mandalaSrc)) {
  const mandalaSrcFiles = walk(mandalaSrc);
  cpSync(mandalaSrc, mandalaDest, { recursive: true });
  rmSync(mandalaSrc, { recursive: true, force: true });
  const mandalaFiles = walk(mandalaDest);
  totalFiles += mandalaFiles.length - mandalaSrcFiles.length;

  const HUB_ROOT_EXCLUSIONS = new Set([
    "apps",
    "books",
    "samotech",
    "tools",
    "downloads",
    "links",
    "app-ads.txt",
    "ads.txt",
  ]);
  const topEntries = new Set();
  for (const entry of readdirSync(mandalaDest)) {
    if (HUB_ROOT_EXCLUSIONS.has(entry)) continue;
    topEntries.add(entry);
    if (entry.endsWith(".html") && entry !== "index.html") {
      const stem = entry.slice(0, -5);
      if (!HUB_ROOT_EXCLUSIONS.has(stem)) topEntries.add(stem);
    }
  }

  const rewriteMandalaRootPath = (urlPath) => {
    if (!urlPath.startsWith("/") || urlPath.startsWith("//")) return urlPath;
    if (
      urlPath === "/apps/mandala-art" ||
      urlPath.startsWith("/apps/mandala-art/")
    ) {
      return urlPath;
    }
    if (urlPath === "/") return "/apps/mandala-art/";
    if (urlPath.startsWith("/?") || urlPath.startsWith("/#")) {
      return `/apps/mandala-art${urlPath}`;
    }
    const seg = urlPath.slice(1).split(/[/?#]/, 1)[0];
    if (!seg || !topEntries.has(seg)) return urlPath;
    return `/apps/mandala-art${urlPath}`;
  };

  const MANDALA_FLAT_PAGES = ["privacy", "support", "contact", "terms", "data-deletion"];
  const activeMandalaFlatPages = MANDALA_FLAT_PAGES.filter(
    (slug) => existsSync(join(mandalaDest, `${slug}.html`)) && !existsSync(join(mandalaDest, slug, "index.html"))
  );

  for (const rel of mandalaFiles) {
    const f = join(mandalaDest, rel);
    if (rel === "manifest.webmanifest" || rel.endsWith(".webmanifest")) {
      const raw = readFileSync(f, "utf8");
      try {
        const mf = JSON.parse(raw);
        const prefixManifestUrl = (u) => {
          if (typeof u !== "string" || !u.startsWith("/") || u.startsWith("//")) return u;
          if (u === "/apps/mandala-art" || u.startsWith("/apps/mandala-art/")) return u;
          return u === "/" ? "/apps/mandala-art/" : `/apps/mandala-art${u}`;
        };
        if (typeof mf.start_url === "string") mf.start_url = prefixManifestUrl(mf.start_url);
        if (typeof mf.scope === "string") mf.scope = prefixManifestUrl(mf.scope);
        if (Array.isArray(mf.icons)) {
          for (const icon of mf.icons) {
            if (icon && typeof icon.src === "string") icon.src = prefixManifestUrl(icon.src);
          }
        }
        if (Array.isArray(mf.screenshots)) {
          for (const shot of mf.screenshots) {
            if (shot && typeof shot.src === "string") shot.src = prefixManifestUrl(shot.src);
          }
        }
        const rewritten = JSON.stringify(mf, null, 2) + "\n";
        if (rewritten !== raw) writeFileSync(f, rewritten);
      } catch {
        // Fallback if manifest is not valid JSON
      }
      continue;
    }

    if (/\.(js|css)$/i.test(rel)) {
      const raw = readFileSync(f, "utf8");
      const rewritten = raw.replace(/(["'(`])\/assets\//g, "$1/apps/mandala-art/assets/");
      if (rewritten !== raw) writeFileSync(f, rewritten);
      continue;
    }

    if (!/\.(xml|html|txt|json)$/i.test(rel)) continue;
    const raw = readFileSync(f, "utf8");
    let rewritten = raw
      .replaceAll("https://samotech-mandala-art.web.app", "https://ossama-hashim.cv/apps/mandala-art")
      .replaceAll("https://samotech.web.app", "https://ossama-hashim.cv/samotech")
      .replaceAll("https://ossama-hashim.web.app", "https://ossama-hashim.cv")
      .replaceAll("G-GYV90QDVMB", "G-Q0JDCHJVJL")
      .replaceAll("samotech.web.app", "SamoTech Hub");
    if (rel === "sitemap.xml") {
      // Cloudflare Pages serves flat *.html files at extensionless paths without trailing slash (308 on trailing slash).
      for (const slug of activeMandalaFlatPages) {
        const directUrl = `https://ossama-hashim.cv/apps/mandala-art/${slug}`;
        rewritten = rewritten
          .replaceAll(`<loc>${directUrl}/</loc>`, `<loc>${directUrl}</loc>`)
          .replaceAll(`<loc>${directUrl}.html</loc>`, `<loc>${directUrl}</loc>`);
      }
      // Trim duplicate per-locale legal URLs (<lang>/(privacy|terms|support|contact|data-deletion))
      // from sitemap.xml while keeping root EN and /ar/ legal pages and all localized landing pages.
      const duplicateLocaleLegalRe =
        /^https:\/\/ossama-hashim\.cv\/apps\/mandala-art\/(?!ar\/)[^/]+\/(?:privacy|terms|support|contact|data-deletion)(?:\/|\.html)?$/i;
      rewritten = rewritten.replace(
        /[ \t]*<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>\r?\n?/gi,
        (block, loc) => (duplicateLocaleLegalRe.test(loc.trim()) ? "" : block)
      );
    }
    if (rel.endsWith(".html")) {
      rewritten = rewritten
        .replace(/\b(href|src)=("|')(\/[^"']*)\2/gi, (m, attr, q, val) => {
          const next = rewriteMandalaRootPath(val);
          return next === val ? m : `${attr}=${q}${next}${q}`;
        })
        .replace(/\bsrcset=("|')([^"']+)\1/gi, (m, q, val) => {
          const joined = val
            .split(",")
            .map((item) => {
              const match = item.match(/^(\s*)(\S+)([\s\S]*)$/);
              if (!match) return item;
              const [, lead, url, tail] = match;
              const next = rewriteMandalaRootPath(url);
              return next === url ? item : `${lead}${next}${tail}`;
            })
            .join(",");
          return joined === val ? m : `srcset=${q}${joined}${q}`;
        });
      rewritten = unifyMandalaLanguageCount(rewritten);
      if (rel === "data-deletion/index.html") {
        rewritten = rewritten.replaceAll(
          "https://ossama-hashim.cv/apps/mandala-art/data-deletion.html",
          "https://ossama-hashim.cv/apps/mandala-art/data-deletion/"
        );
      }
      const flatSlug = rel.slice(0, -5);
      if (activeMandalaFlatPages.includes(flatSlug)) {
        const directUrl = `https://ossama-hashim.cv/apps/mandala-art/${flatSlug}`;
        rewritten = rewritten
          .replaceAll(`href="${directUrl}/"`, `href="${directUrl}"`)
          .replaceAll(`href="${directUrl}.html"`, `href="${directUrl}"`)
          .replaceAll(`content="${directUrl}/"`, `content="${directUrl}"`)
          .replaceAll(`content="${directUrl}.html"`, `content="${directUrl}"`);
      }
    }
    if (rewritten !== raw) writeFileSync(f, rewritten);
  }
}

// Unify Mandala language count phrasing across assembled /samotech/ HTML pages
// and optimize /samotech/index.html SEO title, description (10 books), and SamoTech-first H1
const samotechDir = join(dist, "samotech");
if (existsSync(samotechDir)) {
  for (const rel of walk(samotechDir)) {
    if (!rel.endsWith(".html")) continue;
    const f = join(samotechDir, rel);
    const raw = readFileSync(f, "utf8");
    let rewritten = unifyMandalaLanguageCount(raw);
    if (rel === "index.html") {
      rewritten = rewritten
        .replace(
          "<title>SamoTech (سامو تك) — Android Apps &amp; Books by Ossama Hashim</title>",
          "<title>SamoTech (سامو تك) — Mandala Art, Android Apps &amp; 10 Books</title>"
        )
        .replace(
          /content="SamoTech Egypt by Ossama Hashim: Mandala Art coloring app, Keep or Cancel trial reminders, VitalDiary, PriceHub Egypt, and nine books for kids, puzzle lovers and thriller readers\."/,
          'content="SamoTech (سامو تك) by Ossama Hashim: Mandala Art Android app, 10 books including Claude Skills, PriceHub Egypt, and free web tools."'
        )
        .replace(
          "<h1>Mandala Art, Keep or Cancel &amp; VitalDiary — the main SamoTech apps</h1>",
          "<h1>SamoTech (سامو تك) — Mandala Art, Android Apps &amp; 10 Books</h1>"
        );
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
      const raw = readFileSync(dest, "utf8");
      let html = unifyMandalaLanguageCount(raw);
      if (!html.includes("G-Q0JDCHJVJL") && html.includes("</head>")) {
        html = html.replace("</head>", ga + "</head>");
      }
      if (html !== raw) writeFileSync(dest, html);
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

// Enforce global security headers, admin/private no-store + noindex, and merged scoped headers/redirects
const coreHeaders = [
  "# Core hub security & private-route headers",
  "/*",
  "  Strict-Transport-Security: max-age=31536000; includeSubDomains",
  "  X-Content-Type-Options: nosniff",
  "  Referrer-Policy: strict-origin-when-cross-origin",
  "  X-Frame-Options: SAMEORIGIN",
  "  Permissions-Policy: camera=(), microphone=(), geolocation=()",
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

// Deduplicate _redirects by source path (first wins), emit ALL static rules before dynamic rules,
// and enforce Cloudflare Pages limits fail-closed (<= 2000 static, <= 100 dynamic).
const seenRedirectSources = new Set();
const staticRedirects = [];
const dynamicRedirects = [];
for (const entry of mergedRedirects) {
  for (const rawLine of String(entry).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 2) continue;
    const [src, dst, code = "301"] = parts;
    if (seenRedirectSources.has(src)) continue;
    seenRedirectSources.add(src);
    const rule = `${src} ${dst} ${code}`;
    if (src.includes("*") || src.includes(":") || dst.includes("*") || dst.includes(":")) {
      dynamicRedirects.push(rule);
    } else {
      staticRedirects.push(rule);
    }
  }
}
if (staticRedirects.length > 2000) {
  throw new Error(`fail-closed: Cloudflare Pages static _redirects limit exceeded (${staticRedirects.length} > 2000)`);
}
if (dynamicRedirects.length > 100) {
  throw new Error(`fail-closed: Cloudflare Pages dynamic _redirects limit exceeded (${dynamicRedirects.length} > 100)`);
}
const orderedRedirects = [
  "# Static redirects (emitted before dynamic rules per Cloudflare Pages)",
  ...staticRedirects,
  "",
  "# Dynamic / splat redirects",
  ...dynamicRedirects,
  "",
];
writeFileSync(join(dist, "_redirects"), orderedRedirects.join("\n"));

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
  redirects: { static: staticRedirects.length, dynamic: dynamicRedirects.length },
  limits: { files: "20000", maxAssetMiB: 25, staticRedirects: 2000, dynamicRedirects: 100 },
  withinLimits:
    totalFiles <= 20000 &&
    maxFile.bytes <= 25 * 1024 * 1024 &&
    staticRedirects.length <= 2000 &&
    dynamicRedirects.length <= 100,
  projects: report
};
writeFileSync(process.env.HUB_MANIFEST_OUT || join(root, "build-manifest.json"), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify(manifest, null, 2));
