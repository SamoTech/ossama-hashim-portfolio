# Ossama Hashim — Unified Hub & Portfolio

**Live hub: https://ossama-hashim.cv/** · **All links: https://ossama-hashim.cv/links/**

The personal portfolio and unified domain hub for **Ossama Hashim** (IT Manager, Security & AI Engineer, Android Developer at SamoTech, and Independent Author).

## Routed Hub Architecture

The portfolio origin (`ossama-hashim.web.app`, Firebase Hosting project `samotech-4f690`) is served at `https://ossama-hashim.cv/` behind a Cloudflare Worker router (`ossama-hashim-router`) that also mounts independently hosted SamoTech apps and web tools under one canonical domain:

- `/` — Main portfolio & book catalog
- `/links/` — Unified bio & links directory
- `/books/claude-skills-for-small-business/` — 60 Free Ready-to-Install `SKILL.md` catalog & companion book
- `/samotech/` — SamoTech Android Studio hub
- `/apps/mandala-art/`, `/apps/keep-or-cancel/`, `/apps/pricehub/` — Apps & PriceHub Egypt
- `/tools/radio/`, `/tools/policyforge/`, `/tools/repo-registry/`, `/tools/kdp-cover-fixer/` — Free web tools

## Books (10 Published Titles)

- *Claude Skills for Small Business* — 60 Ready-to-Install `SKILL.md` Packages (Kindle & Paperback)
- *The Names Beneath the Static* — Psychological thriller (Kindle & Paperback)
- *Mark Her Absent* — Thriller (Kindle)
- *Extra Large Print Number Search for Seniors* — Volumes 1, 2, and 3 (Paperback)
- *Nostalgic Seasons Word Search* — Large-print puzzle book (Paperback)
- *My First Ancient Egypt ABC & Numbers Adventure* — Children's early learning book (Paperback)
- *Little Dino Playtime* — Coloring book for kids ages 4–8 (Paperback)
- *Dinosaur Coloring Book for Kids Ages 4–8* — Coloring book (Paperback)

Book covers live under `public/covers/`. Author page: https://www.amazon.com/author/ossama.hashim

## Contact

- General & consulting: `contact@ossama-hashim.cv`
- Apps & technical support: `support@ossama-hashim.cv`
- Publishing & books: `books@ossama-hashim.cv`

## Tech & Local Development

- React + Vite + Tailwind CSS v4, with server-side rendering and prerendering (`scripts/prerender.mjs`)
- Hosted on Firebase Hosting (`samotech-4f690`, site `ossama-hashim`) behind `https://ossama-hashim.cv/`

```sh
npm install
npm run dev      # local dev server on port 3000
npm run build    # production build + SSR prerender into dist/
npm run preview  # preview the production build
```
