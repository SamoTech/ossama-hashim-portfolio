import { useState } from 'react';
import { BookOpen, Download, ExternalLink, ArrowRight, Sparkles } from 'lucide-react';
import { BOOKS, type BookCategory } from '../data/portfolio';

type FilterKey = 'all' | BookCategory;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: `All (${BOOKS.length})` },
  { key: 'ai', label: 'AI & Tech (1)' },
  { key: 'fiction', label: 'Thrillers & Horror (2)' },
  { key: 'puzzles', label: 'Large-Print Puzzles (4)' },
  { key: 'kids', label: 'Kids & Coloring (3)' },
];

export default function BookCatalog() {
  const [active, setActive] = useState<FilterKey>('all');

  const visibleBooks =
    active === 'all' ? BOOKS : BOOKS.filter((b) => b.category === active);

  return (
    <section id="books" className="deferred-section scroll-mt-24 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 text-brass font-semibold text-xs uppercase tracking-[0.16em]">
            <BookOpen size={15} />
            <span>Books &amp; Publishing</span>
          </p>
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-ink tracking-tight mt-1.5">
            Published Books &amp; Playbooks
          </h2>
        </div>
        <p className="text-moss text-sm max-w-md leading-relaxed">
          Ten titles spanning practical AI workflows, psychological thrillers, folk horror, senior-friendly large-print puzzles, and children’s coloring books.
        </p>
      </div>

      {/* Category Filter Tabs (accessible role=tablist, non-color underline indicator) */}
      <div
        role="tablist"
        aria-label="Filter books by category"
        className="flex items-center gap-1 overflow-x-auto border-b border-line pb-px"
      >
        {FILTERS.map((f) => {
          const isSelected = active === f.key;
          return (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActive(f.key)}
              className="catalog-tab shrink-0 px-4 py-2.5 text-sm font-semibold text-moss hover:text-ink transition-colors cursor-pointer"
            >
              {f.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {visibleBooks.map((book) => (
          <article
            key={book.id}
            className="bg-white rounded-2xl p-6 sm:p-7 border border-line/80 shadow-xs flex flex-col justify-between gap-5 hover:border-brass/70 transition-colors"
          >
            <div className="space-y-4">
              <div className="flex items-start gap-4">
                {book.cover ? (
                  book.coverWebp ? (
                    <picture className="w-24 sm:w-28 shrink-0 self-start">
                      <source srcSet={book.coverWebp} type="image/webp" />
                      <img
                        loading="lazy"
                        decoding="async"
                        src={book.cover}
                        alt={book.coverAlt ?? book.title}
                        width="112"
                        height="149"
                        className="w-full aspect-[3/4] rounded-xl object-cover shadow-sm border border-line-soft"
                      />
                    </picture>
                  ) : (
                    <img
                      loading="lazy"
                      decoding="async"
                      src={book.cover}
                      alt={book.coverAlt ?? book.title}
                      width="112"
                      height="149"
                      className="w-24 sm:w-28 shrink-0 self-start aspect-[3/4] rounded-xl object-cover shadow-sm border border-line-soft"
                    />
                  )
                ) : (
                  <div className="w-24 sm:w-28 shrink-0 self-start aspect-[3/4] rounded-xl bg-pine text-cream p-3 flex flex-col justify-between shadow-sm border border-brass/40">
                    <Sparkles size={18} className="text-brass-bright" />
                    <span className="font-serif text-xs font-bold leading-snug">
                      Claude Skills for Small Business
                    </span>
                    <span className="font-mono text-[10px] text-brass-bright uppercase tracking-wider">
                      60 Skills
                    </span>
                  </div>
                )}
                <div className="min-w-0 space-y-1.5">
                  <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-brass">
                    {book.badge}
                  </span>
                  <h3 className="text-xl font-serif font-bold text-ink leading-snug">
                    {book.title}
                  </h3>
                  <p className="text-moss text-sm leading-relaxed">
                    {book.summary}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              {book.links.map((item) => (
                <div
                  key={item.href + item.label}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-cream border border-line-soft"
                >
                  <span className="text-sm font-medium text-ink">{item.label}</span>
                  <a
                    href={item.href}
                    aria-label={item.ariaLabel?.includes(item.action) ? item.ariaLabel : [item.action, item.ariaLabel].filter(Boolean).join(" — ")}
                    target={item.external ? '_blank' : undefined}
                    rel={item.external ? 'noopener noreferrer' : undefined}
                    download={item.download ? true : undefined}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-leaf hover:text-pine whitespace-nowrap shrink-0"
                  >
                    <span>{item.action}</span>
                    {item.download ? (
                      <Download size={13} />
                    ) : item.external ? (
                      <ExternalLink size={12} />
                    ) : (
                      <ArrowRight size={12} />
                    )}
                  </a>
                </div>
              ))}
            </div>
          </article>
        ))}
      </div>

      {/* Free Reader Samples & Amazon Author Bar */}
      <div
        id="free-samples"
        className="scroll-mt-24 bg-pine text-cream rounded-3xl p-7 sm:p-9 border border-brass/30 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brass-bright">
              Try Before You Buy · No Account Required
            </p>
            <h3 className="text-2xl sm:text-3xl font-serif font-bold text-white mt-1">
              Free Companion Downloads &amp; Reader Samples
            </h3>
          </div>
          <a
            href="https://www.amazon.com/author/ossama.hashim"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brass hover:bg-brass-bright text-white text-sm font-semibold transition-colors shrink-0"
          >
            <span>Amazon Author Page</span>
            <ExternalLink size={14} />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <a
            href="/downloads/ALL-60-CLAUDE-SKILLS.zip"
            download
            className="group rounded-2xl bg-pine-deep/70 hover:bg-pine-deep border border-cream/15 p-4 flex flex-col justify-between gap-2 transition-colors"
          >
            <span className="font-serif font-bold text-white">60 Claude Skills (.zip)</span>
            <span className="text-xs text-cream/80">Copy-ready SKILL.md bundles + fixtures</span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brass-bright pt-1">
              <span>Download ZIP</span>
              <Download size={13} />
            </span>
          </a>
          <a
            href="https://drive.google.com/file/d/13u4BYn5EnnwkEg5sF5SrxCPDUbpNPyol/view?usp=drivesdk"
            target="_blank"
            rel="noopener noreferrer"
            className="group rounded-2xl bg-pine-deep/70 hover:bg-pine-deep border border-cream/15 p-4 flex flex-col justify-between gap-2 transition-colors"
          >
            <span className="font-serif font-bold text-white">2 Large-Print Puzzles</span>
            <span className="text-xs text-cream/80">Printable PDF sample from Vol. 1</span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brass-bright pt-1">
              <span>Download PDF</span>
              <ExternalLink size={12} />
            </span>
          </a>
          <a
            href="https://drive.google.com/file/d/1d-QVzT2xoBsgjVqVCQlUW9LbgLuZVNVr/view?usp=drivesdk"
            target="_blank"
            rel="noopener noreferrer"
            className="group rounded-2xl bg-pine-deep/70 hover:bg-pine-deep border border-cream/15 p-4 flex flex-col justify-between gap-2 transition-colors"
          >
            <span className="font-serif font-bold text-white">12 Coloring Pages</span>
            <span className="text-xs text-cream/80">Free printable pack from 3 kids’ books</span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brass-bright pt-1">
              <span>Download PDF</span>
              <ExternalLink size={12} />
            </span>
          </a>
          <a
            href="https://www.youtube.com/watch?v=X3bWQNa-sTo"
            target="_blank"
            rel="noopener noreferrer"
            className="group rounded-2xl bg-pine-deep/70 hover:bg-pine-deep border border-cream/15 p-4 flex flex-col justify-between gap-2 transition-colors"
          >
            <span className="font-serif font-bold text-white">Chapter 1 Audio</span>
            <span className="text-xs text-cream/80">The Names Beneath the Static (YouTube)</span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brass-bright pt-1">
              <span>Listen Free</span>
              <ExternalLink size={12} />
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
