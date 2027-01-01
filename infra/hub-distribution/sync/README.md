# Automatic staging sync orchestrator

Staging only, $0, no production path. Deploys the **pinned** `../releases.json`
assembly to the Cloudflare Pages project **`samotech-hub-staging`** (Direct
Upload, preview branch `staging`, `X-Robots-Tag: noindex`). The workflow file
is the one unavoidable exception to "everything under `infra/hub-distribution/`":
GitHub only runs workflows from `.github/workflows/hub-staging-sync.yml`, and it
is a thin caller — all logic is here in `sync/`.

## Triggers

| Trigger | What runs |
|---|---|
| `workflow_dispatch` (`mode=dry-run`, default) | validate + tests + plan + dry-run deploy preview |
| `workflow_dispatch` (`mode=deploy-staging`) | + fetch pinned SHAs, build, assemble, Direct Upload to staging |
| `repository_dispatch` type `hub-source-released` | debounce 90s → validate/plan/drift → build + deploy staging **from the pin** |
| `schedule` `17 */6 * * *` | reconciliation only: validate + pin-vs-`main` drift report (~1 min, never deploys) |

Debounce: `concurrency: {group: hub-staging-sync, cancel-in-progress: false}` —
one run at a time, queued runs are replaced by the newest, a running upload is
never killed mid-flight; plus the 90s dispatch sleep so bursts coalesce.

## Pins are the approval gate

`releases.json` SHAs are the only deployable code. A dispatch payload
`{"project": "keep", "sha": "<40-hex>"}` is advisory: if it differs from the
pin, the run reports "pin-update PR required" and still deploys only the pin.
Pin bumps remain a one-commit approved PR (see `../PUBLISHING.md` option A);
the workflow has `permissions: contents: read` and cannot write back. This
keeps the PriceHub deploy-only rule and per-section approval intact.

Source repos opt in with a push-to-main step (needs a token secret in that
repo with permission to dispatch to the Portfolio repo — owner setup):

```yaml
- run: |
    gh api repos/SamoTech/ossama-hashim-portfolio/dispatches \
      -f event_type=hub-source-released \
      -F 'client_payload[project]=keep' -F "client_payload[sha]=$GITHUB_SHA"
  env: { GH_TOKEN: "${{ secrets.HUB_DISPATCH_TOKEN }}" }
```

## Secrets (placeholders — nothing set, nothing exposed)

Add as **environment secrets** on environment `hub-staging` in the Portfolio
repo, only when Samo approves enabling deploys:

- `CLOUDFLARE_API_TOKEN` — scoped to Pages Edit on `samotech-hub-staging` only
- `CLOUDFLARE_ACCOUNT_ID`
- `HUB_SOURCE_TOKEN` — optional, only if a source repo is private (read-only)

Until then `deploy --mode=deploy-staging` fails closed naming the missing
placeholder; dry-run/validate/plan/drift work with no secrets at all. Deploy
uses `wrangler@4 pages deploy` (Cloudflare Pages Direct Upload via API token),
hard-guarded in `orchestrator.mjs` to project `samotech-hub-staging` + branch
`staging`; any other target throws before any network call.

## Build plan honesty

`build-plan.json` marks each project's build command/output `verified` only
where grounded in that repo's `package.json` (checked 2027-01-01: portfolio,
portal+mandala). The other six outputs are **unverified** (no root
`package.json`, or build script with unconfirmed output dir, or Next.js export
unconfirmed) and `build` fails closed naming them — confirm each output dir,
set `verified: true`, and the same workflow runs end-to-end. No output dir was
guessed.

## Proof

```sh
node --test sync/orchestrator.test.mjs   # manifest/guard/candidate tests
node sync/orchestrator.mjs validate      # pins + build-plan check
node sync/orchestrator.mjs plan          # per-project plan JSON
node sync/orchestrator.mjs deploy --mode=dry-run        # prints upload cmd, no network
node sync/orchestrator.mjs deploy --mode=deploy-staging # fails closed: secret placeholder
```
