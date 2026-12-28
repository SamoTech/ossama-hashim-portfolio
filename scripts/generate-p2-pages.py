#!/usr/bin/env python3
"""Generate P2 static pages: /books/<slug>/, /samples/, /work/.

Data below is copied from the existing homepage copy and index.html
JSON-LD only. No prices, reviews or new claims are introduced.
Buttondown: set BUTTONDOWN_USERNAME once the owner creates the account;
until then the email capture falls back to a mailto link so no visitor
ever hits a broken form.
"""
import html
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://ossama-hashim.web.app"
EMAIL = "ossam.hashim@gmail.com"
BUTTONDOWN_USERNAME = ""  # owner to create account, then set username here

BOOKS = [
    {
        "slug": "the-names-beneath-the-static",
        "title": "The Names Beneath the Static",
        "badge": "Psychological thriller",
        "genre": "Psychological thriller",
        "cover": "/covers/The-Names-Beneath-the-Static.jpg",
        "description": "A dead radio frequency crackles back to life with a name. Listen to Chapter 1 before you buy.",
        "editions": [
            ("Kindle edition", "https://www.amazon.com/dp/B0HQWJB8SQ", "https://schema.org/EBook"),
            ("Paperback edition", "https://www.amazon.com/dp/B0HQWH7TTK", "https://schema.org/Paperback"),
        ],
        "sample": ("Listen to Chapter 1 free (AI narration)", "https://www.youtube.com/watch?v=X3bWQNa-sTo"),
    },
    {
        "slug": "my-first-ancient-egypt-abc-and-numbers-adventure",
        "title": "My First Ancient Egypt ABC & Numbers Adventure",
        "badge": "Children's book, ages 3-6",
        "genre": "Children's book, ages 3-6",
        "cover": "/covers/Egypt-ABC.jpg",
        "description": "A children's book for ages 3-6, available in paperback on Amazon.",
        "editions": [("Paperback edition", "https://www.amazon.com/dp/B0HQD85FLN", "https://schema.org/Paperback")],
        "sample": ("Download 12 free coloring pages", "/samples/free-coloring-pages.pdf"),
    },
    {
        "slug": "little-dino-playtime",
        "title": "Little Dino Playtime: Big and Easy Dinosaur Coloring Book for Kids Ages 4-8",
        "badge": "Children's coloring book, ages 4-8",
        "genre": "Children's coloring book, ages 4-8",
        "cover": "/covers/Little-Dino-Playtime.jpg",
        "description": "A big and easy dinosaur coloring book for kids ages 4-8, available in paperback on Amazon.",
        "editions": [("Paperback edition", "https://www.amazon.com/dp/B0HP83RCTV", "https://schema.org/Paperback")],
        "sample": ("Download 12 free coloring pages", "/samples/free-coloring-pages.pdf"),
    },
    {
        "slug": "dinosaur-coloring-book-for-kids-ages-4-8",
        "title": "Dinosaur Coloring Book for Kids Ages 4-8",
        "badge": "Children's coloring book, ages 4-8",
        "genre": "Children's coloring book, ages 4-8",
        "cover": "/covers/Dinosaur-Coloring-Book.jpg",
        "description": "A dinosaur coloring book for kids ages 4-8, available in paperback on Amazon.",
        "editions": [("Paperback edition", "https://www.amazon.com/dp/B0HP7NBD9V", "https://schema.org/Paperback")],
        "sample": ("Download 12 free coloring pages", "/samples/free-coloring-pages.pdf"),
    },
    {
        "slug": "extra-large-print-number-search-volume-1",
        "title": "Extra Large Print Number Search Puzzle Book for Seniors: 100 Easy-to-Read Number Find Brain Games",
        "badge": "Large-print puzzle book for seniors",
        "genre": "Large-print puzzle book for seniors",
        "cover": "/covers/Number-Search-Puzzle-Book.jpg",
        "description": "Easy-to-read number puzzles in extra-large print. Try two printable puzzles before choosing a volume.",
        "editions": [("Paperback edition", "https://www.amazon.com/dp/B0HTYRV9SR", "https://schema.org/Paperback")],
        "sample": ("Try 2 free puzzles", "/samples/number-search-printable-sample.pdf"),
    },
    {
        "slug": "extra-large-print-number-search-volume-2",
        "title": "Extra Large Print Number Search Puzzle Book for Seniors: Volume 2 — 100 All-New Easy-to-Read Number Find Brain Games to Keep Your Mind Sharp",
        "badge": "Large-print puzzle book for seniors",
        "genre": "Large-print puzzle book for seniors",
        "cover": "/covers/Number-Search-Volume-2.jpg",
        "description": "Volume 2 of the extra-large print number search series, available in paperback on Amazon.",
        "editions": [("Paperback edition", "https://www.amazon.com/dp/B0HV8HMSSB", "https://schema.org/Paperback")],
        "sample": ("Try 2 free puzzles", "/samples/number-search-printable-sample.pdf"),
    },
    {
        "slug": "extra-large-print-number-search-volume-3",
        "title": "Extra Large Print Number Search Puzzle Book for Seniors: Volume 3",
        "badge": "Large-print puzzle book for seniors",
        "genre": "Large-print puzzle book for seniors",
        "cover": "/covers/Number-Search-Volume-3.jpg",
        "description": "100 brand-new number search puzzles — not one grid repeated from Volume 1 or 2. Extra-large print, four levels from easy warm-ups to eight-direction hunts, solutions for every puzzle, and no arithmetic.",
        "editions": [("Paperback edition", "https://www.amazon.com/dp/B0HW2JN5QJ", "https://schema.org/Paperback")],
        "sample": ("Try 2 free puzzles", "/samples/number-search-printable-sample.pdf"),
    },
    {
        "slug": "nostalgic-seasons-word-search",
        "title": "Nostalgic Seasons Word Search",
        "badge": "Word search puzzle book",
        "genre": "Word search puzzle book",
        "cover": "/covers/Nostalgic-Seasons-Word-Search.jpg",
        "description": "A seasonal word search puzzle book, now live on Amazon.",
        "editions": [("Paperback edition", "https://www.amazon.com/dp/B0HW8SH6QH", "https://schema.org/Paperback")],
        "sample": None,
    },
    {
        "slug": "mark-her-absent",
        "title": "Mark Her Absent: A Folk Horror Novella",
        "badge": "Folk horror novella",
        "genre": "Folk horror novella",
        "cover": "/covers/Mark-Her-Absent.jpg",
        "description": "Five names on the door. One line left blank.",
        "editions": [("Kindle edition", "https://www.amazon.com/dp/B0HWJYN833", "https://schema.org/EBook")],
        "sample": None,
    },
]

CSS = """*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;background:#f7f2e7;color:#17352b;line-height:1.55}
header,footer{max-width:880px;margin:auto;padding:20px 18px}header{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
header a,footer a{color:#17352b;font-weight:650}nav{display:flex;gap:16px;flex-wrap:wrap}
main{max-width:880px;margin:auto;padding:12px 18px 48px}h1{font-family:Georgia,serif;line-height:1.15;margin:10px 0}
.badge{display:inline-block;background:#efe6d2;border-radius:999px;padding:3px 12px;font-size:.85rem;font-weight:650}
.card{background:#fff;border:1px solid #d8cfba;border-radius:20px;padding:22px;margin:18px 0}
.cover{width:min(300px,100%);height:auto;border-radius:16px;display:block}
.btn{display:inline-flex;align-items:center;min-height:48px;padding:12px 18px;margin:6px 8px 6px 0;background:#17352b;color:#fff;border-radius:14px;text-decoration:none;font-weight:700}
.btn.secondary{background:#fff;color:#17352b;border:1px solid #d8cfba}
form.capture{display:flex;gap:10px;flex-wrap:wrap;margin:14px 0}form.capture input{flex:1 1 240px;min-height:48px;padding:12px;border:1px solid #b9ab8d;border-radius:14px;font:inherit}
form.capture button{min-height:48px;padding:12px 18px;border:0;border-radius:14px;background:#17352b;color:#fff;font:inherit;font-weight:700;cursor:pointer}
.small{font-size:.9rem;color:#4a6359}img{max-width:100%}"""

GA = """<script async src="https://www.googletagmanager.com/gtag/js?id=G-S5E4Y26Y2J"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-S5E4Y26Y2J');</script>"""


def capture_html(secondary=False):
    if BUTTONDOWN_USERNAME:
        return f"""<form class="capture" action="https://buttondown.com/api/emails/embed-subscribe/{BUTTONDOWN_USERNAME}" method="post" target="_blank">
<label class="small" for="bd-email" style="flex-basis:100%">Get the next free pack by email</label>
<input id="bd-email" type="email" name="email" required placeholder="you@example.com" autocomplete="email">
<button type="submit">Subscribe</button>
<p class="small" style="flex-basis:100%">One email when a new free pack is ready. No spam; unsubscribe any time. Downloads stay free without subscribing.</p>
</form>"""
    cls = "btn secondary" if secondary else "btn"
    return f"""<p><a class="{cls}" href="mailto:{EMAIL}?subject=Next%20free%20pack">Get the next free pack by email</a></p>
<p class="small">Email capture via Buttondown is being set up; until then this button opens an email to {EMAIL}. Downloads stay free without subscribing.</p>"""


def page(title, description, canonical, body, jsonld=None, og_image=None):
    ld = f'<script type="application/ld+json">{json.dumps(jsonld, ensure_ascii=False)}</script>' if jsonld else ""
    og = f'<meta property="og:image" content="{og_image}">' if og_image else ""
    tw_img = f'<meta name="twitter:image" content="{og_image}">' if og_image else ""
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(description, quote=True)}">
<link rel="canonical" href="{canonical}">
<meta property="og:title" content="{html.escape(title, quote=True)}"><meta property="og:description" content="{html.escape(description, quote=True)}">
<meta property="og:type" content="website"><meta property="og:url" content="{canonical}">{og}
<meta property="og:site_name" content="Ossama Hashim">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{html.escape(title, quote=True)}"><meta name="twitter:description" content="{html.escape(description, quote=True)}">{tw_img}
<link rel="icon" type="image/png" href="/favicon.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>{CSS}</style>{GA}{ld}</head>
<body>
<header><a href="/">Ossama Hashim</a><nav><a href="/#books">Books</a><a href="/samples/">Free samples</a><a href="/mandala/">Mandala Art</a><a href="/links/">All links</a></nav></header>
<main>{body}</main>
<footer><p class="small">© Ossama Hashim · <a href="mailto:{EMAIL}">{EMAIL}</a> · <a href="/">Home</a> · <a href="/links/">All links</a></p></footer>
<script>document.querySelectorAll('[data-event]').forEach(function(a){{a.addEventListener('click',function(){{if(window.gtag)gtag('event',a.dataset.event,{{product_id:a.dataset.product||'',link_url:a.href}})}})}});</script>
</body></html>
"""


def write(rel, content):
    p = ROOT / "public" / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(content, encoding="utf-8")
    print("wrote", rel)


TITLE = {
    "little-dino-playtime": "Little Dino Playtime: Dinosaur Coloring Book Ages 4-8",
    "the-names-beneath-the-static": "The Names Beneath the Static: Psychological Thriller",
    "nostalgic-seasons-word-search": "Nostalgic Seasons Word Search Puzzle Book",
}

RELATED = {
    "the-names-beneath-the-static": ["mark-her-absent"],
    "mark-her-absent": ["the-names-beneath-the-static"],
    "my-first-ancient-egypt-abc-and-numbers-adventure": ["little-dino-playtime", "dinosaur-coloring-book-for-kids-ages-4-8"],
    "little-dino-playtime": ["dinosaur-coloring-book-for-kids-ages-4-8", "my-first-ancient-egypt-abc-and-numbers-adventure"],
    "dinosaur-coloring-book-for-kids-ages-4-8": ["little-dino-playtime", "my-first-ancient-egypt-abc-and-numbers-adventure"],
    "extra-large-print-number-search-volume-1": ["extra-large-print-number-search-volume-2", "extra-large-print-number-search-volume-3", "nostalgic-seasons-word-search"],
    "extra-large-print-number-search-volume-2": ["extra-large-print-number-search-volume-1", "extra-large-print-number-search-volume-3", "nostalgic-seasons-word-search"],
    "extra-large-print-number-search-volume-3": ["extra-large-print-number-search-volume-1", "extra-large-print-number-search-volume-2", "nostalgic-seasons-word-search"],
    "nostalgic-seasons-word-search": ["extra-large-print-number-search-volume-1", "extra-large-print-number-search-volume-2", "extra-large-print-number-search-volume-3"],
}

SHORT = {
    "little-dino-playtime": "Little Dino Playtime",
    "extra-large-print-number-search-volume-1": "Extra Large Print Number Search Vol. 1",
    "extra-large-print-number-search-volume-2": "Extra Large Print Number Search Vol. 2",
    "extra-large-print-number-search-volume-3": "Extra Large Print Number Search Vol. 3",
}


def crumb(items):
    return {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + u}
        for i, (n, u) in enumerate(items)]}


def faq(qas):
    return {"@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q,
         "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in qas]}


def faq_html(qas):
    return ('<div class="card"><h2>Frequently asked questions</h2>'
            + "".join(f"<h3>{html.escape(q)}</h3><p>{html.escape(a)}</p>" for q, a in qas)
            + "</div>")


def book_pages():
    for b in BOOKS:
        url = f"{SITE}/books/{b['slug']}/"
        short = SHORT.get(b["slug"], b["title"])
        editions_txt = " and ".join(label.lower() for label, _, _ in b["editions"])
        lead = (f"{short} by Ossama Hashim is a {b['badge'].lower()}. "
                f"{b['description']} Available on Amazon in {editions_txt}.")
        qas = [
            (f"What is {short}?", lead),
            (f"Who wrote {short}?",
             f"{short} was written by Ossama Hashim, an author and Android developer from Cairo, Egypt."),
            (f"Where can I buy {short}?",
             f"{short} is available on Amazon in {editions_txt}. Use the Amazon button on this page."),
        ]
        if b["sample"]:
            qas.append((f"Is there a free sample of {short}?",
                        f"Yes. {b['sample'][0]} from this page, and see all free samples at {SITE}/samples/ with no account needed."))
        else:
            qas.append(("Are there free samples from Ossama Hashim?",
                        f"Yes. Free printable samples and Chapter 1 audio are at {SITE}/samples/, with no account needed."))
        offers = [
            {"@type": "Offer", "url": u, "availability": "https://schema.org/InStock"}
            for _, u, _ in b["editions"]
        ]
        jsonld = {"@context": "https://schema.org", "@graph": [
            {"@type": "Book", "name": b["title"], "genre": b["genre"],
             "bookFormat": [f for _, _, f in b["editions"]],
             "url": url, "image": SITE + b["cover"], "description": lead,
             "inLanguage": "en",
             "author": {"@type": "Person", "name": "Ossama Hashim", "url": SITE + "/"},
             "offers": offers if len(offers) > 1 else offers[0]},
            crumb([("Home", "/"), ("Books", "/#books"), (short, f"/books/{b['slug']}/")]),
            faq(qas),
        ]}
        buttons = "".join(
            f'<a class="btn{" secondary" if i else ""}" data-event="amazon_click" data-product="{b["slug"]}" href="{u}" target="_blank" rel="noopener noreferrer">View {html.escape(label.lower())} on Amazon</a>'
            for i, (label, u, _) in enumerate(b["editions"])
        )
        asins = " · ".join(
            f"{html.escape(label)} ASIN {u.rsplit('/', 1)[-1]}"
            for label, u, _ in b["editions"])
        sample = ""
        if b["sample"]:
            label, href = b["sample"]
            ext = ' target="_blank" rel="noopener noreferrer"' if href.startswith("http") or href.endswith(".pdf") else ""
            sample = f'<p><a class="btn secondary" data-event="sample_click" data-product="{b["slug"]}" href="{href}"{ext}>{html.escape(label)}</a></p>'
        body = f"""<p><a href="/#books">\u2190 All books</a></p>
<h1>{html.escape(b['title'])}</h1>
<p><span class="badge">{html.escape(b['badge'])}</span></p>
<p>{html.escape(lead)}</p>
<div class="card"><img class="cover" src="{b['cover']}" alt="Cover of {html.escape(b['title'], quote=True)}" width="600" height="800">
<p>{buttons}</p>{sample}
<p class="small">By Ossama Hashim. {asins}. Questions: <a href="mailto:{EMAIL}">{EMAIL}</a></p></div>
{faq_html(qas)}
<div class="card"><h2>Free samples</h2>{capture_html(secondary=True)}
<p><a href="/samples/">See all free samples</a> \u00b7 <a href="/links/">All links</a></p></div>"""
        by_slug = {x["slug"]: x for x in BOOKS}
        rel = "".join(
            f'<p><a href="/books/{r}/">{html.escape(SHORT.get(r, by_slug[r]["title"]))}</a>'
            f' — {html.escape(by_slug[r]["badge"])}</p>'
            for r in RELATED.get(b["slug"], []))
        if rel:
            body += f'<div class="card"><h2>Related books</h2>{rel}</div>'
        desc = lead if len(lead) <= 160 else lead[:157].rsplit(" ", 1)[0] + "\u2026"
        title = TITLE.get(b["slug"], f"{short} \u2014 Ossama Hashim")
        write(f"books/{b['slug']}/index.html",
              page(title, desc, url, body, jsonld, SITE + b["cover"]))


def samples_page():
    body = f"""<h1>Free samples</h1>
<p>Printable files and audio, free to download. No account needed, and downloads never require an email.</p>
<div class="card"><h2>Get the next free pack by email</h2>{capture_html()}</div>
<div class="card"><h2>2 large-print puzzles</h2>
<p>From Extra Large Print Number Search. Print and try them first.</p>
<p><a class="btn" data-event="sample_click" data-product="number_search_puzzles" href="/samples/number-search-printable-sample.pdf" target="_blank" rel="noopener noreferrer">Download puzzle sample (PDF)</a></p></div>
<div class="card"><h2>12 coloring pages</h2>
<p>Free coloring pages from 3 books, ready to print.</p>
<p><a class="btn" data-event="sample_click" data-product="coloring_pages" href="/samples/free-coloring-pages.pdf" target="_blank" rel="noopener noreferrer">Download coloring sample (PDF)</a></p></div>
<div class="card"><h2>Chapter 1 audio</h2>
<p>Listen to Chapter 1 of The Names Beneath the Static (AI narration).</p>
<p><a class="btn" data-event="chapter_click" data-product="names_chapter_1" href="https://www.youtube.com/watch?v=X3bWQNa-sTo" target="_blank" rel="noopener noreferrer">Listen free on YouTube</a></p></div>
<p><a href="/#books">Browse the books</a> · <a href="/links/">All links</a></p>"""
    qas = [
        ("Are the samples really free?",
         "Yes. The printable files and audio are free to download. No account is needed, and downloads never require an email."),
        ("What free samples are available?",
         "2 large-print puzzles from Extra Large Print Number Search, 12 coloring pages from 3 books, and Chapter 1 audio of The Names Beneath the Static (AI narration)."),
        ("Who made these free samples?",
         "The free samples are from books by Ossama Hashim, an author and Android developer from Cairo, Egypt."),
    ]
    body = body.replace('<p><a href="/#books">Browse the books</a>',
                        faq_html(qas) + '<p><a href="/#books">Browse the books</a>')
    graph = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "name": "Free Samples — Ossama Hashim",
         "url": f"{SITE}/samples/", "inLanguage": "en",
         "author": {"@type": "Person", "name": "Ossama Hashim", "url": SITE + "/"}},
        crumb([("Home", "/"), ("Free samples", "/samples/")]), faq(qas)]}
    write("samples/index.html", page(
        "Free Samples — Ossama Hashim",
        "Free printable samples from Ossama Hashim: 2 large-print puzzles, 12 coloring pages, and Chapter 1 audio. No account needed.",
        f"{SITE}/samples/", body, graph, SITE + "/og-image.jpg"))


def work_page():
    body = f"""<h1>Windows support &amp; hardening</h1>
<div class="card"><h2>What I do</h2>
<p>Remote Windows support, and Group Policy and Intune hardening.</p></div>
<div class="card"><h2>Remote support offer</h2>
<p>500 EGP for Egyptians, 25 USD for everyone else. Please prepare AnyDesk or RustDesk before the session.</p>
<p><a class="btn" data-event="contact_click" data-product="windows_support" href="mailto:{EMAIL}?subject=Remote%20Windows%20support">Email {EMAIL}</a></p></div>
<div class="card"><h2>PolicyForge</h2>
<p>Windows security policy intelligence - 207 Group Policy, registry, PowerShell and Intune mappings, plus a free read-only Windows audit.</p>
<p><a class="btn" data-event="outbound_click" data-product="policyforge" href="https://ms-gpo.vercel.app/" target="_blank" rel="noopener noreferrer">Open PolicyForge</a></p></div>
<p><a href="/projects/">Open-source projects</a> · <a href="/">Home</a></p>"""
    qas = [
        ("What Windows services does Ossama Hashim offer?",
         "Remote Windows support, and Group Policy and Intune hardening."),
        ("How much does remote Windows support cost?",
         "500 EGP for Egyptians, 25 USD for everyone else. Please prepare AnyDesk or RustDesk before the session."),
        ("How do I book Windows support?",
         f"Email {EMAIL} to book remote Windows support or Group Policy and Intune hardening."),
    ]
    body = body.replace('<p><a href="/projects/">Open-source projects</a>',
                        faq_html(qas) + '<p><a href="/projects/">Open-source projects</a>')
    graph = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "name": "Windows Support & Hardening — Ossama Hashim",
         "url": f"{SITE}/work/", "inLanguage": "en",
         "author": {"@type": "Person", "name": "Ossama Hashim", "url": SITE + "/"}},
        crumb([("Home", "/"), ("Windows support", "/work/")]), faq(qas)]}
    write("work/index.html", page(
        "Windows Support & Hardening — Ossama Hashim",
        "Remote Windows support and Group Policy and Intune hardening by Ossama Hashim, plus PolicyForge, a free Windows security policy tool.",
        f"{SITE}/work/", body, graph, SITE + "/og-image.jpg"))


def sitemap():
    urls = [("/", "1.0"), ("/mandala/", "0.9"), ("/links/", "0.9"), ("/projects/", "0.8"),
            ("/samples/", "0.8"), ("/work/", "0.7")]
    urls += [(f"/books/{b['slug']}/", "0.8") for b in BOOKS]
    entries = "\n".join(
        f"  <url><loc>{SITE}{u}</loc><lastmod>2026-12-24</lastmod><changefreq>weekly</changefreq><priority>{p}</priority></url>"
        for u, p in urls)
    (ROOT / "public" / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + entries + "\n</urlset>\n", encoding="utf-8")
    print("wrote sitemap.xml", len(urls), "urls")


if __name__ == "__main__":
    book_pages()
    samples_page()
    work_page()
    # sitemap() intentionally not called: public/sitemap.xml also carries
    # VitalDiary EN/AR URLs that this generator does not know about.
