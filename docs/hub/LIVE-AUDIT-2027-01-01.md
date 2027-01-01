# Public HTTP baseline — 1 January 2027

Read-only retrieval of the canonical Hub, public route HTML and sitemap XML. No production deployment, workflow execution, analytics test hit or authenticated transaction was performed.

| Check | Observation |
|---|---|
| Core destinations | All 10 return HTTP 200; each has its own title, H1 and self-canonical. |
| SamoTech app details | Luca Download Manager, Multi Model Chat, Egypt Travel Guide and VitalDiary return 200 with distinct titles and self-canonicals. VitalDiary identifies itself as Closed Beta. |
| Book detail/series pages | The established canonical book URLs return 200; the Number Search series comparison exists. The incorrectly recorded /books/nostalgic-seasons/ returned 404; the established /books/nostalgic-seasons-word-search/ returned 200. Correct the registry and preserve the old reference with a narrow 301 in Firebase source. |
| Sitemap hierarchy | Root index and 12 child sitemaps responded 200; 2,775 distinct Hub-domain page URL entries after excluding image-location elements. This is sitemap coverage, not Google-indexed pages. |
| Crawlability | robots.txt and llms.txt returned 200; an intentionally nonexistent path returned 404 with noindex. KDP admin returned noindex,nofollow in HTML and response header; authenticated access control was not tested. |
| GA4 | Central G-Q0JDCHJVJL observed on portfolio, links, portal, PriceHub, PolicyForge, RepoSource and book pages. Radio and KDP external opt-in scripts used separate properties at the time of live audit. Source-only alignment is separate from the live state. Mandala and Keep or Cancel HTML did not reveal a direct ID; external scripts and consent/event delivery need verification. |

The source sitemap in this repository lists 15 Firebase pages; the live edge index aggregates independent projects. Do not replace the aggregated index with the portfolio sitemap. Private source locations and infrastructure identifiers are deliberately excluded.

## Recovery/release gate

Before any owner-approved deployment: run local lint, production build and `npm run test:hub`, verify the exact release artifact, route-specific static content, hydration in a real browser, mobile/navigation, canonical/robots/sitemap paths and relevant conversion CTAs. Check the current deployment IDs and production URL mappings, document a verified rollback artifact/commit, and record the owner's explicit approval. Do not execute workflows or publish to resolve a source-only task. For a genuine live regression, establish the first bad release, compare to known-good artifact and prepare a small tested fix; request explicit authorization before changing production.

Limits: HTTP retrieval is not a full JS browser or accessibility audit. Search Console index coverage, Core Web Vitals field data, real analytics consent state, sales, store installs, and admin authentication were not verified. Do not infer impact or report projections as actual results.
