# SamoTech Hub Distribution (delivery-only, hosted in Portfolio repo)

Workers Static Assets, assets-first. Aggregates exact pinned source builds of the
independent hub projects into one static distribution served at the existing
canonical paths of https://ossama-hashim.cv/ — no public URL changes.

- Source repos stay independent and remain source of truth.
- `releases.json` pins per-project repo + SHA + mount + build output.
- `scripts/build.mjs` assembles `dist/` from local artifact dirs (CI fetches
  pinned SHAs), injects unified GA Consent Mode snippet once per public page
  (except Radio/KDP which load it from their analytics.js, and private routes),
  generates root robots.txt + sitemap index, fails on path collisions.
- Worker code (`src/index.js`) runs ONLY for genuine dynamic paths
  (KDP API). All HTML/CSS/JS/images/downloads are static assets: free,
  unlimited, no Worker invocation, immune to the 100k/day Free cap.
- No production cutover without Samo approval per section. Rollback = previous
  Worker version / routing restore; old Pages projects and legacy 301 hosts stay.
