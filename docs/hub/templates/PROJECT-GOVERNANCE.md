# Reusable project governance template

Create AGENTS.md: read the central Master Standard at https://github.com/SamoTech/ossama-hashim-portfolio/blob/main/docs/hub/MASTER-STANDARD.md (pin reviewed commit and version 1.0.0 after approval), then local HUB-INTEGRATION.md; follow central agent rules.

Create HUB-INTEGRATION.md: purpose, lifecycle, public URL, legacy URL, hosting, source, visibility, canonical, sitemap, internal links, GA4, monetization, evidence and unknowns. Keep confidential fields in restricted records only.

README.md: preserve existing useful content; link integration and runbooks. DEPLOYMENT.md: exact local build/test commands, target verification, manual approval and smoke tests. RECOVERY.md: known-good commit/artifact hashes, isolated restoration, rollback steps and approval. Never copy conflicting central rules; record version and review updates.

## Android repository protection

Android application source repositories are preservation-only by default. Only the owner or an AI assistant explicitly authorized by the owner for the specific task may develop or modify them. No other changes, including documentation, automation, dependency updates, branches or PRs, are authorized by general Hub integration permission. Read-only inventory is allowed; keep web portal work separate. Do not change existing repository protections.
