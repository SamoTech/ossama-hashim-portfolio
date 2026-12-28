# SEO 2027 — Keyword / Intent Map + Off-Page Plan (internal, $0, no deploy)

Date: 2026-12-27. Scope: portfolio books / Mandala / VitalDiary / links.
No search-volume numbers are claimed here: none were measured in this audit.
Validate every primary keyword against Google Search Console queries and
Bing Webmaster data after the next deploy, then re-rank this map by real
impressions. One primary intent per URL; do not target the same primary
keyword on two URLs (cannibalization guard in the last column).

## Keyword / intent map — books

| URL | Primary keyword (target) | Secondary / long-tail | Intent | CTA / KPI event | Cannibalization guard |
|---|---|---|---|---|---|
| `/books/the-names-beneath-the-static/` | The Names Beneath the Static psychological thriller | radio horror novel, psychological thriller Kindle, Chapter 1 audio | Transactional + sample-first | Amazon Kindle/paperback (`amazon_click`), Chapter 1 (`sample_click`) | Home targets author name, not this title; `/links/` is navigational only |
| `/books/mark-her-absent/` | Mark Her Absent folk horror novella | folk horror novella Kindle, short horror novella | Transactional | Amazon Kindle (`amazon_click`) | Distinct from Names (thriller vs folk horror); cross-linked as related only |
| `/books/my-first-ancient-egypt-abc-and-numbers-adventure/` | ancient Egypt ABC book for kids ages 3-6 | Egypt alphabet picture book, ABC and numbers adventure | Transactional (parent/teacher) | Amazon paperback, free coloring pages (`sample_click`) | Not a "local Egypt" page; do not target Cairo/Egypt local intent here |
| `/books/little-dino-playtime/` | Little Dino Playtime dinosaur coloring book ages 4-8 | big and easy dinosaur coloring book, toddler dinosaur coloring | Transactional (parent) | Amazon paperback, free coloring pages | Brand-first title separates it from the generic dinosaur title below |
| `/books/dinosaur-coloring-book-for-kids-ages-4-8/` | dinosaur coloring book for kids ages 4-8 | dinosaur coloring pages kids, paperback coloring book | Transactional (parent) | Amazon paperback, free coloring pages | Generic-keyword owner; Little Dino must not reuse this exact primary |
| `/books/extra-large-print-number-search-volume-1/` | extra large print number search puzzle book for seniors | number find puzzles large print, easy number search seniors | Transactional + sample-first | Amazon paperback, 2 free puzzles (`sample_click`) | Volume 1 owns "start here / try sample" angle |
| `/books/extra-large-print-number-search-volume-2/` | extra large print number search volume 2 seniors | all-new number search puzzles large print | Transactional (returning) | Amazon paperback | Must keep "Volume 2 / all-new" in title+H1; never target the unnumbered primary |
| `/books/extra-large-print-number-search-volume-3/` | extra large print number search volume 3 seniors | new number search puzzles solutions large print | Transactional (returning) | Amazon paperback | Same rule as Vol. 2; "not repeated from Vol. 1-2" is its differentiator |
| `/books/nostalgic-seasons-word-search/` | nostalgic seasons word search puzzle book | seasonal word search book, word search puzzles paperback | Transactional | Amazon paperback | Word search ≠ number search; do not merge with the Number Search primaries |

## Keyword / intent map — apps and hubs

| URL | Primary keyword (target) | Secondary / long-tail | Intent | CTA / KPI event | Guard |
|---|---|---|---|---|---|
| `/mandala/` | relaxing mandala coloring app Android | mandala color book app, color by number mandala, no account coloring app | Transactional (install) | Google Play (`play_click`) | Play listing owns store search (ASO); this page owns web search + brand |
| `/vitaldiary/` | manual wellness journal app Android | wellness diary app, daily notes water sleep journal | Informational → beta | Closed Beta page | Never target medical/diagnosis/treatment/medication keywords; disclaimer on every page |
| `/ar/vitaldiary/` | دفتر يوميات عافية أندرويد | يوميات صحية يدوية، تتبع الماء والنوم يدويًا | Informational → beta | Arabic beta page | Arabic intent only; hreflang pair with EN, no mixed-language targeting |
| `/vitaldiary/beta/` + `/ar/vitaldiary/beta/` | VitalDiary closed beta Google Play | join VitalDiary beta, become a tester | Transactional (tester) | Play testing link | Beta intent only; remove/retarget at production launch |
| `/vitaldiary/premium/` + AR | VitalDiary Premium | VitalDiary premium price, restore purchase | Transactional | Play (in-app) | No price in schema/copy until owner approves a dated price |
| Keep or Cancel (external tester page, linked from `/` and `/links/`) | subscription tracker closed testing Android | trials and bills reminder app | Transactional (tester) | Tester page (`tester_click` on `/links/`) | No portfolio landing page yet — gap, needs owner-approved copy before creating one |
| `/` | Ossama Hashim author Android developer | SamoTech books apps | Navigational / entity | Books, Mandala, samples | Entity home; do not target any single book primary here |
| `/links/` | Ossama Hashim all links | books free samples Mandala Art links | Navigational (bio link) | All outbound events already tracked | Bio-link hub, not an SEO landing page; keep direct Amazon/Play CTAs |
| `/samples/` | free printable coloring pages and large print puzzles | free number search puzzles printable, free coloring pages PDF | Informational / lead | PDF downloads (`sample_click`), email capture | Sample intent only; book pages keep transactional primaries |
| `/work/` | remote Windows support Group Policy Intune hardening | Windows hardening consultant Egypt | Transactional (service) | Email (`contact_click`) | Only page with local/Egypt service intent (500 EGP Egyptians) |
| `/projects/` | Ossama Hashim open source projects SamoTech | open source tools SamoTech | Navigational / entity | GitHub/tools | Supports E-E-A-T entity, not a sales page |

## Analytics tag check (2026-12-27)

- One GA4 property `G-S5E4Y26Y2J` across the site. Before this change it was
  present on home, `/links/`, `/mandala/` and all 16 VitalDiary EN/AR pages,
  and missing from the 9 book pages, `/samples/`, `/work/` and `/projects/`
  (removed deliberately in commit `0dc9a19` "no analytics beyond P1-4").
- This change unifies the same tag on those 12 pages and adds outbound events
  matching `/links/` naming: `amazon_click`, `sample_click`, `chapter_click`,
  `play_click` (Mandala), `contact_click`, `outbound_click`, each with
  `product_id` + `link_url`. **Owner decision needed before deploy:** this
  reverses the `0dc9a19` scope; without it, book-page SEO → Amazon clicks are
  unmeasurable. No new vendor, no new data type.
- Still unmeasured: home-page (React) Amazon/Play clicks — pageview only.
  Add the same `data-event` convention in `src/App.tsx` in a later change.
- 404 page intentionally has no tag.
- No Amazon Associates tag anywhere on the portfolio (verified by grep for
  `tag=` / `associates`); Amazon links are plain `/dp/<ASIN>` URLs.

## Off-page plan only ($0 — nothing executed in this change)

Priority order; every item needs owner approval of exact copy/destination
before publishing, and platform rules checked first (no paid links, no PBN,
no review/rating incentives, no sub-for-sub, no ban evasion).

1. **Entity consistency (GEO):** same name/logo/bio-link (`/links/`) on Amazon
   Author, Goodreads, YouTube, Instagram, Threads, TikTok, Pinterest, X,
   LinkedIn, GitHub — all already in home `sameAs`. Verify each profile links
   back to the portfolio; fix mismatches one by one.
2. **Owned surfaces first:** YouTube video/Short descriptions → matching book
   page (not only Amazon); Pinterest pins → `/samples/` and book pages;
   DailyLaunch/ListYour listings → `/mandala/`; Play listing website field →
   `/mandala/`; VitalDiary Play listing → `/vitaldiary/`.
3. **Book discovery:** Goodreads author page + each title claimed/linked;
   Amazon Author page bio → portfolio; LibraryThing/Open Library author
   records if claimable free.
4. **Sample-led outreach:** free coloring/number-search PDFs to teacher,
   homeschool, senior-activity and library newsletters/blogs that accept
   free printables — pitch the sample, link `/samples/`.
5. **Egypt ABC angle:** children's-book reviewers/teachers (US/UK/CA/AU),
   Egypt-in-the-classroom resource lists — link the Egypt ABC book page.
6. **App directories (free tiers only):** Mandala/VitalDiary/Keep or Cancel
   on already-used launch directories; claim, don't duplicate listings.
7. **Local:** author entity is Cairo, Egypt (stated on site); `/work/` is the
   only local-intent service. No Google Business Profile, no invented
   address — not applicable to a digital-only author/app studio.
8. **Measurement loop:** weekly GSC + Bing queries per URL vs this map;
   GA4 events per product; judge by Amazon/Play outbound clicks and sample
   downloads, not impressions alone. IndexNow ping only on deploy/update,
   never resubmit an unchanged sitemap.

## Known content gaps (need source data, not invented)

- Book pages are thin (~150 words + templated FAQ). Add per-book specs only
  from the KDP record of truth: page count, trim size, publication date,
  interior preview image, "who it is for / not for", series reading order.
- No prices in Book/Offer schema: Amazon/Play prices change; add only with a
  dated, owner-approved price and a review cadence.
- Keep or Cancel has no portfolio landing page (closed testing only).
- Buttondown username still unset; email capture falls back to mailto.
