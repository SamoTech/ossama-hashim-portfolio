// Offline checks for the recovered router module. Exercises only
// self-contained paths; never calls an origin and never deploys.
import worker from "./worker.js";

function assert(cond, label) {
  if (!cond) throw new Error("FAIL: " + label);
  console.log("ok - " + label);
}

assert(typeof worker.fetch === "function", "default export has fetch handler");

const robots = await worker.fetch(new Request("https://ossama-hashim.cv/robots.txt"));
assert(robots.status === 200, "robots.txt returns 200");
const robotsBody = await robots.text();
assert(robotsBody.includes("Sitemap: https://ossama-hashim.cv/sitemap.xml"), "robots.txt advertises hub sitemap");

const www = await worker.fetch(new Request("https://www.ossama-hashim.cv/links/"));
assert(www.status === 301, "www canonicalises with 301");
assert(www.headers.get("location") === "https://ossama-hashim.cv/links/", "www redirect targets apex path");

const alias = await worker.fetch(new Request("https://ossama-hashim.cv/mandala/ar/"));
assert(alias.status === 301, "legacy /mandala alias redirects");
assert(
  alias.headers.get("location") === "https://ossama-hashim.cv/apps/mandala-art/ar/",
  "legacy /mandala alias targets /apps/mandala-art/"
);

const sitemap = await worker.fetch(new Request("https://ossama-hashim.cv/sitemap.xml"));
assert(sitemap.status === 200, "sitemap index returns 200");
const sitemapBody = await sitemap.text();
assert(sitemapBody.includes("/apps/mandala-art/sitemap.xml"), "sitemap index lists Mandala child");

console.log("all router checks passed");
