import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { verifyHubDist } from "./build-hub-dist.mjs";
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

test("scripts/build.mjs orders static redirects before dynamic, moves Mandala without duplication, and rewrites Mandala paths", () => {
  const work = mkdtempSync(join(tmpdir(), "hub-build-test-"));
  try {
    const portfolioDir = join(work, "portfolio");
    const portalDir = join(work, "portal");
    const radioDir = join(work, "radio");
    const distDir = join(work, "dist");
    const manifestOut = join(work, "build-manifest.json");
    const releasesFile = join(work, "releases.local.json");

    mkdirSync(join(portfolioDir, "books/free-printables"), { recursive: true });
    writeFileSync(join(portfolioDir, "index.html"), "<html><head></head><body><a href='/books/free-printables/'>Books</a></body></html>");
    writeFileSync(join(portfolioDir, "favicon.png"), "png");
    writeFileSync(join(portfolioDir, "books/free-printables/index.html"), "<html><head></head><body>Free</body></html>");

    mkdirSync(join(portalDir, "mandala-art/assets"), { recursive: true });
    mkdirSync(join(portalDir, "mandala-art/ar/privacy"), { recursive: true });
    mkdirSync(join(portalDir, "mandala-art/af/privacy"), { recursive: true });
    mkdirSync(join(portalDir, "mandala-art/data-deletion"), { recursive: true });
    writeFileSync(
      join(portalDir, "index.html"),
      "<html><head></head><body>Portal featuring Mandala Art in 70+ languages and over 70 Languages.</body></html>"
    );
    writeFileSync(join(portalDir, "mandala-art/theme.css"), "body{background:url(/assets/bg.webp);}");
    writeFileSync(join(portalDir, "mandala-art/site.js"), "const img = '/assets/icon.png'; const keep = '/apps/mandala-art/assets/icon.png';");
    writeFileSync(join(portalDir, "mandala-art/assets/bg.webp"), "webp");
    writeFileSync(join(portalDir, "mandala-art/assets/icon.png"), "png");
    writeFileSync(join(portalDir, "mandala-art/manifest.webmanifest"), JSON.stringify({
      start_url: "/",
      icons: [{ src: "/assets/icon.png", sizes: "192x192" }],
    }));
    writeFileSync(join(portalDir, "mandala-art/ar/index.html"), "<html><head></head><body>AR</body></html>");
    writeFileSync(join(portalDir, "mandala-art/ar/privacy/index.html"), "<html><head></head><body>AR Privacy</body></html>");
    writeFileSync(join(portalDir, "mandala-art/af/index.html"), "<html><head></head><body>AF</body></html>");
    writeFileSync(join(portalDir, "mandala-art/af/privacy/index.html"), "<html><head></head><body>AF Privacy</body></html>");
    writeFileSync(
      join(portalDir, "mandala-art/index.html"),
      [
        "<html><head>",
        '<link rel="stylesheet" href="/theme.css?v=1">',
        '<link rel="manifest" href="/manifest.webmanifest">',
        '<script src="/site.js"></script>',
        "</head><body>",
        '<a href="/" class="brand">Mandala Art</a>',
        '<a href="/" aria-current="page">Home</a>',
        '<a href="/#features">Features</a>',
        '<p>Supports over 70 languages, 70+ languages, and <strong>over 70 Languages</strong>.</p>',
        '<img src="/assets/icon.png" srcset="/assets/icon.png 1x, /assets/bg.webp 2x">',
        '<a href="/ar/">Arabic</a>',
        '<a href="/apps/mandala-art/ar/">Already Prefixed</a>',
        '<a href="/books/free-printables/">Books</a>',
        '<a href="/samotech/">Portal</a>',
        '<a href="/app-ads.txt">Ads</a>',
        '<a href="https://example.com/assets/x.png">External</a>',
        "</body></html>",
      ].join("\n")
    );
    writeFileSync(
      join(portalDir, "mandala-art/data-deletion/index.html"),
      '<html><head><link rel="canonical" href="https://samotech-mandala-art.web.app/data-deletion.html"></head><body>Delete</body></html>'
    );
    for (const slug of ["privacy", "support", "contact", "terms"]) {
      writeFileSync(
        join(portalDir, `mandala-art/${slug}.html`),
        `<html><head><link rel="canonical" href="https://samotech-mandala-art.web.app/${slug}/" /><meta property="og:url" content="https://samotech-mandala-art.web.app/${slug}/" /></head><body>${slug}</body></html>`
      );
    }
    writeFileSync(
      join(portalDir, "mandala-art/sitemap.xml"),
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        '<url><loc>https://samotech-mandala-art.web.app/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/privacy/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/support/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/contact/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/terms/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/ar/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/ar/privacy/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/ar/terms/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/af/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/af/privacy/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/af/terms/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/af/support/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/af/contact/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/af/data-deletion/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/es-419/</loc></url>' +
        '<url><loc>https://samotech-mandala-art.web.app/es-419/privacy/</loc></url>' +
        "</urlset>"
    );

    mkdirSync(radioDir, { recursive: true });
    writeFileSync(join(radioDir, "index.html"), "<html><head></head><body>Radio</body></html>");
    writeFileSync(
      join(radioDir, "_redirects"),
      [
        "/old-station /new-station 301",
        "/mandala /wrong-override 301",
        "/legacy/* /stations/:splat 301",
      ].join("\n")
    );

    writeFileSync(
      releasesFile,
      JSON.stringify({
        projects: [
          { name: "portfolio", mount: "", localPath: portfolioDir, injectGa: true },
          { name: "portal+mandala", mount: "samotech", localPath: portalDir, injectGa: true },
          { name: "radio", mount: "tools/radio", localPath: radioDir, injectGa: false },
        ],
      })
    );

    const res = spawnSync("node", [join(root, "scripts/build.mjs")], {
      encoding: "utf8",
      env: { ...process.env, RELEASES_FILE: releasesFile, HUB_DIST_DIR: distDir, HUB_MANIFEST_OUT: manifestOut },
    });
    assert.equal(res.status, 0, res.stderr || res.stdout);

    // Mandala moved, not duplicated
    assert.equal(existsSync(join(distDir, "samotech/mandala-art")), false);
    assert.equal(existsSync(join(distDir, "apps/mandala-art/index.html")), true);

    // Redirects: all static before first dynamic, deduplicated, includes /samotech/mandala-art
    const redirectLines = readFileSync(join(distDir, "_redirects"), "utf8")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"));
    const firstDynamicIdx = redirectLines.findIndex((l) => l.includes("*") || l.includes(":"));
    const lastStaticIdx = redirectLines.reduce((acc, l, i) => (!l.includes("*") && !l.includes(":") ? i : acc), -1);
    assert.ok(firstDynamicIdx > lastStaticIdx, "all static redirects must precede dynamic redirects");
    assert.ok(redirectLines.includes("/tools/radio/old-station /tools/radio/new-station 301"));
    assert.ok(redirectLines.includes("/samotech/mandala-art /apps/mandala-art/ 301"));
    assert.ok(redirectLines.includes("/samotech/mandala-art/* /apps/mandala-art/:splat 301"));

    // Mandala HTML, manifest, JS, CSS, canonical rewrites
    const mandalaHtml = readFileSync(join(distDir, "apps/mandala-art/index.html"), "utf8");
    assert.match(mandalaHtml, /href="\/apps\/mandala-art\/theme\.css\?v=1"/);
    assert.match(mandalaHtml, /href="\/apps\/mandala-art\/manifest\.webmanifest"/);
    assert.match(mandalaHtml, /src="\/apps\/mandala-art\/site\.js"/);
    assert.match(mandalaHtml, /srcset="\/apps\/mandala-art\/assets\/icon\.png 1x, \/apps\/mandala-art\/assets\/bg\.webp 2x"/);
    assert.match(mandalaHtml, /href="\/apps\/mandala-art\/ar\/"/);
    assert.match(mandalaHtml, /href="\/books\/free-printables\/"/);
    assert.match(mandalaHtml, /href="\/samotech\/"/);
    assert.match(mandalaHtml, /href="\/app-ads\.txt"/);
    assert.match(mandalaHtml, /<a href="\/apps\/mandala-art\/" class="brand">Mandala Art<\/a>/);
    assert.match(mandalaHtml, /<a href="\/apps\/mandala-art\/" aria-current="page">Home<\/a>/);
    assert.match(mandalaHtml, /<a href="\/apps\/mandala-art\/#features">Features<\/a>/);
    assert.doesNotMatch(mandalaHtml, /href="\/"/);
    assert.match(mandalaHtml, /Supports 87 languages, 87 languages, and <strong>87 Languages<\/strong>\./);
    assert.doesNotMatch(mandalaHtml, /over 70|70\+/i);
    assert.match(mandalaHtml, /href="https:\/\/example\.com\/assets\/x\.png"/);
    assert.doesNotMatch(mandalaHtml, /\/apps\/mandala-art\/apps\/mandala-art\//);

    // SamoTech HTML also unifies language count phrasing to 87
    const samotechHtml = readFileSync(join(distDir, "samotech/index.html"), "utf8");
    assert.match(samotechHtml, /Mandala Art in 87 languages and 87 Languages\./);
    assert.doesNotMatch(samotechHtml, /over 70|70\+/i);

    const mf = JSON.parse(readFileSync(join(distDir, "apps/mandala-art/manifest.webmanifest"), "utf8"));
    assert.equal(mf.start_url, "/apps/mandala-art/");
    assert.equal(mf.icons[0].src, "/apps/mandala-art/assets/icon.png");

    assert.match(readFileSync(join(distDir, "apps/mandala-art/theme.css"), "utf8"), /url\(\/apps\/mandala-art\/assets\/bg\.webp\)/);
    const siteJs = readFileSync(join(distDir, "apps/mandala-art/site.js"), "utf8");
    assert.match(siteJs, /'\/apps\/mandala-art\/assets\/icon\.png'/);
    assert.doesNotMatch(siteJs, /\/apps\/mandala-art\/apps\/mandala-art\//);

    const deletionHtml = readFileSync(join(distDir, "apps/mandala-art/data-deletion/index.html"), "utf8");
    assert.match(deletionHtml, /href="https:\/\/ossama-hashim\.cv\/apps\/mandala-art\/data-deletion\/"/);

    // Mandala flat-file pages normalize sitemap <loc> and HTML canonical/og:url to direct-200 non-trailing-slash URLs
    const mandalaSitemap = readFileSync(join(distDir, "apps/mandala-art/sitemap.xml"), "utf8");
    for (const slug of ["privacy", "support", "contact", "terms"]) {
      assert.ok(mandalaSitemap.includes(`<loc>https://ossama-hashim.cv/apps/mandala-art/${slug}</loc>`));
      assert.ok(!mandalaSitemap.includes(`<loc>https://ossama-hashim.cv/apps/mandala-art/${slug}/</loc>`));
      const flatHtml = readFileSync(join(distDir, `apps/mandala-art/${slug}.html`), "utf8");
      assert.ok(flatHtml.includes(`href="https://ossama-hashim.cv/apps/mandala-art/${slug}"`));
      assert.ok(flatHtml.includes(`content="https://ossama-hashim.cv/apps/mandala-art/${slug}"`));
    }
    // Keep localized landing pages and /ar/ legal pages in sitemap.xml
    assert.ok(mandalaSitemap.includes("<loc>https://ossama-hashim.cv/apps/mandala-art/ar/</loc>"));
    assert.ok(mandalaSitemap.includes("<loc>https://ossama-hashim.cv/apps/mandala-art/ar/privacy/</loc>"));
    assert.ok(mandalaSitemap.includes("<loc>https://ossama-hashim.cv/apps/mandala-art/ar/terms/</loc>"));
    assert.ok(mandalaSitemap.includes("<loc>https://ossama-hashim.cv/apps/mandala-art/af/</loc>"));
    assert.ok(mandalaSitemap.includes("<loc>https://ossama-hashim.cv/apps/mandala-art/es-419/</loc>"));
    // Trim duplicate per-locale legal URLs from sitemap.xml while keeping their HTML files intact
    for (const removed of [
      "https://ossama-hashim.cv/apps/mandala-art/af/privacy/",
      "https://ossama-hashim.cv/apps/mandala-art/af/terms/",
      "https://ossama-hashim.cv/apps/mandala-art/af/support/",
      "https://ossama-hashim.cv/apps/mandala-art/af/contact/",
      "https://ossama-hashim.cv/apps/mandala-art/af/data-deletion/",
      "https://ossama-hashim.cv/apps/mandala-art/es-419/privacy/",
    ]) {
      assert.ok(!mandalaSitemap.includes(`<loc>${removed}</loc>`), `expected ${removed} to be trimmed from sitemap.xml`);
    }
    assert.equal(existsSync(join(distDir, "apps/mandala-art/af/privacy/index.html")), true);

    // Global /* safe security headers present in merged _headers
    const headersText = readFileSync(join(distDir, "_headers"), "utf8");
    assert.match(headersText, /^\/\*\n  Strict-Transport-Security: max-age=31536000; includeSubDomains/m);
    assert.match(headersText, /X-Content-Type-Options: nosniff/);
    assert.match(headersText, /Referrer-Policy: strict-origin-when-cross-origin/);
    assert.match(headersText, /X-Frame-Options: SAMEORIGIN/);
    assert.match(headersText, /Permissions-Policy: camera=\(\), microphone=\(\), geolocation=\(\)/);

    // Assembled dist passes verifyHubDist gate
    const stats = verifyHubDist(distDir, ["samotech", "apps/mandala-art", "tools/radio"]);
    assert.ok(stats.htmlFilesScanned >= 5);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("verifyHubDist fails closed on missing static asset, unprefixed mounted link, >100 _headers blocks, or root noindex", () => {
  const work = mkdtempSync(join(tmpdir(), "hub-gate-test-"));
  try {
    mkdirSync(join(work, "apps/demo/sub"), { recursive: true });
    writeFileSync(join(work, "index.html"), '<html><body><a href="/cdn-cgi/l/email-protection">ok</a><form action="/tools/kdp-cover-fixer/api/check.json"></form></body></html>');
    writeFileSync(join(work, "apps/demo/index.html"), '<html><body><a href="/apps/demo/sub/">ok</a></body></html>');
    writeFileSync(join(work, "apps/demo/sub/index.html"), "<html><body>sub</body></html>");
    writeFileSync(join(work, "_headers"), "/apps/demo/admin/*\n  X-Robots-Tag: noindex\n");

    // Clean baseline passes
    verifyHubDist(work, ["apps/demo"]);

    // 1. Missing static asset fails closed
    writeFileSync(join(work, "index.html"), '<html><body><script src="/missing.js"></script></body></html>');
    assert.throws(() => verifyHubDist(work, ["apps/demo"]), /missing root-relative static asset/);
    writeFileSync(join(work, "index.html"), "<html><body>ok</body></html>");

    // 2. Unprefixed mounted link fails closed
    writeFileSync(join(work, "apps/demo/index.html"), '<html><body><a href="/sub/">broken</a></body></html>');
    assert.throws(() => verifyHubDist(work, ["apps/demo"]), /unprefixed mounted link/);
    writeFileSync(join(work, "apps/demo/index.html"), '<html><body><a href="/apps/demo/sub/">ok</a></body></html>');

    // 3. Root /* X-Robots-Tag: noindex fails closed
    writeFileSync(join(work, "_headers"), "/*\n  X-Robots-Tag: noindex, nofollow\n");
    assert.throws(() => verifyHubDist(work, ["apps/demo"]), /forbidden root \/\* noindex/);

    // 4. >100 _headers rule blocks fails closed
    const manyBlocks = Array.from({ length: 101 }, (_, i) => `/p/${i}\n  Cache-Control: public`).join("\n");
    writeFileSync(join(work, "_headers"), manyBlocks + "\n");
    assert.throws(() => verifyHubDist(work, ["apps/demo"]), /100 rule-block limit/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
