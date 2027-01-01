# Publishing design (Phase 3) — no visitor Worker

Independent repos keep main → own Pages as today. Distribution updates only on
approved source release:

A (recommended start): pinned manifest. On approved release, update
`releases.json` SHA in distribution repo (one commit) → Cloudflare Workers
Builds builds distribution (fetch pinned SHAs, build each project with correct
base, assemble, GA-inject, sitemap/robots, collision + limits checks) →
deploy new Worker version (assets-first). Last-known-good keeps serving if a
build fails. Build count: one distribution build per approved release;
preview builds OFF; watch 500/month account budget incl. existing Pages.

B (later, if automation wanted): signed GitHub push/deployment webhook →
small build-only handler (never in visitor path) → Pages/Workers deploy hook,
HMAC verify, allowlist repos+main, debounce, idempotent event ledger.

Private source fetch in CI needs a least-privilege GitHub token/App secret in
Cloudflare build env — owner approval + secret setup required. No GitHub
Actions credits. Radio/PriceHub data schedules unchanged; their releases enter
distribution only through the same approved manifest update (PriceHub 48h
freshness gate at build time).

Rollback: redeploy previous distribution Worker version; routing/legacy 301
hosts untouched until separately approved cutover per section.

Staging automation (implemented, staging-only): `.github/workflows/hub-staging-sync.yml`
+ `sync/orchestrator.mjs` — workflow_dispatch / repository_dispatch
(`hub-source-released`) / 6-hourly schedule reconciliation, pinned SHAs only,
concurrency debounce, Direct Upload to `samotech-hub-staging` preview branch
via Cloudflare secret placeholders (unset = fail-closed). No production path.
See `sync/README.md`.
