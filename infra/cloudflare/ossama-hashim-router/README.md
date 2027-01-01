# ossama-hashim-router — recovered deployed source

`worker.js` is the exact deployed module recovered on 2027-01-01 from the
Cloudflare API (`GET /accounts/{account_id}/workers/scripts/ossama-hashim-router/content/v2`),
not a reconstruction. It was not uploaded or modified during recovery, and no
route was changed.

## Deployed identity at recovery

- Script: `ossama-hashim-router`
- Version: 25 (`e0a5400d-f7ac-4d4a-af20-51b31a77ceaa`), deployed at 100%
- Deployment: `50428bd7-ff4b-49f8-9b9c-51039906360b` (2027-01-01T09:20:36Z, source: api)
- Script etag: `9d929e657c2e2812e978f63e27c95e55b3948151aedc8338491a16e3ef54b1fa`
- `worker.js` SHA-256: `a47def4d983b1f339e83dde3513d662b49425a20135501520267f6222f492daf`
  (46,139 bytes, 1,124 lines, single ES module, no imports)
- Compatibility date: `2025-01-01`; compatibility flags: none
- Usage model: `standard`; handlers: `fetch`
- Bindings: none. Secrets: none. Cron schedules: not part of this recovery.
- Routes (fail-closed, `request_limit_fail_open: false`):
  - `ossama-hashim.cv/*`
  - `www.ossama-hashim.cv/*`

Machine-readable copy of the non-secret settings: `recovered-metadata.json`.
Reference Wrangler configuration: `wrangler.toml`. The route fail-closed flag
is a Cloudflare route property that Wrangler config does not express; verify it
in the dashboard/API after any future deploy.

## Safety

This directory is source control only. Deploying this Worker, changing its
routes, or changing origin mappings requires explicit owner approval and a
rollback plan (previous version at recovery time was
`10d6f219-489d-4f8b-9114-041b06d2e087`). The Worker is the sole entry point for
the hub domain, so a bad deploy takes every mounted site down with it.

## Verify locally (no network, no deploy)

```sh
node --check worker.js
node verify.mjs
```

`verify.mjs` imports the module and exercises only self-contained paths
(robots.txt, www canonicalisation, legacy /mandala alias). It never calls an
origin.
