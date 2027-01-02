/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import {
  BookOpen,
  Smartphone,
  Code2,
  Mail,
  ExternalLink,
  Github,
  Linkedin,
  Youtube,
  Instagram,
  Globe,
  Menu,
  X,
  ArrowRight,
  Terminal,
  Download,
  ShieldCheck,
  Package,
  GitPullRequest,
  Copy,
  Check,
  Sparkles,
  Heart,
} from 'lucide-react';
import GitHubStats from './components/GitHubStats';
import BookCatalog from './components/BookCatalog';
import {
  PROOF_STATS,
  DOMAIN_PILLARS,
  WEB_TOOLS,
  ANDROID_APPS,
  PUBLISHED_PACKAGES,
  UPSTREAM_CONTRIBUTIONS,
  OPEN_SOURCE_HIGHLIGHTS,
  FAQ_ITEMS,
} from './data/portfolio';

export default function App() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

  async function handleCopyEmail(email: string) {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(email);
      window.setTimeout(() => setCopiedEmail(null), 2200);
    } catch {
      // Fallback: mailto link remains directly clickable
    }
  }

  return (
    <div className="min-h-screen bg-cream text-ink font-sans selection:bg-brass selection:text-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:bg-pine focus:text-white focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      {/* Compact Sticky Editorial Header */}
      <header className="sticky top-0 z-50 bg-cream/90 backdrop-blur-md border-b border-line/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a
            href="#"
            className="font-bold text-lg text-ink tracking-tight flex items-center gap-2.5 shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-pine text-brass-bright border border-brass/40 flex items-center justify-center font-mono text-xs font-bold shadow-xs">
              OH
            </span>
            <span className="font-serif tracking-tight">Ossama Hashim</span>
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-5 text-sm font-medium text-moss"
          >
            <a href="#about" className="inline-flex items-center min-h-[36px] py-2 hover:text-pine transition-colors">
              About
            </a>
            <a href="#web-tools" className="inline-flex items-center min-h-[36px] py-2 hover:text-pine transition-colors">
              Web Tools
            </a>
            <a href="#apps" className="inline-flex items-center min-h-[36px] py-2 hover:text-pine transition-colors">
              Apps
            </a>
            <a href="#books" className="inline-flex items-center min-h-[36px] py-2 hover:text-pine transition-colors">
              Books
            </a>
            <a href="#github" className="inline-flex items-center min-h-[36px] py-2 hover:text-pine transition-colors">
              Open Source
            </a>
            <a href="#contact" className="inline-flex items-center min-h-[36px] py-2 hover:text-pine transition-colors">
              Contact
            </a>
            <a
              href="/links/"
              className="inline-flex items-center min-h-[36px] gap-1.5 px-3.5 py-2 rounded-lg bg-pine hover:bg-pine-deep text-cream text-xs font-semibold transition-colors"
            >
              <span>All Links</span>
              <ArrowRight size={13} />
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-moss hover:bg-parchment transition-colors"
            aria-label="Toggle Menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-line px-4 pt-2 pb-5 space-y-1 shadow-lg">
            {[
              ['#about', 'About'],
              ['#web-tools', 'Web Tools'],
              ['#apps', 'Android Apps'],
              ['#books', 'Books & Playbooks'],
              ['#github', 'Open Source'],
              ['#contact', 'Contact'],
              ['/samotech/', 'SamoTech Studio'],
              ['/links/', 'All Links Hub'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2.5 text-ink hover:text-leaf font-medium border-b border-line-soft last:border-0"
              >
                {label}
              </a>
            ))}
          </div>
        )}
      </header>

      <main
        id="main"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-24 py-10 sm:py-14"
      >
        {/* 1. EXECUTIVE HERO & CREDIBILITY BAR */}
        <section className="space-y-10">
          <div className="flex flex-col-reverse md:flex-row items-center justify-between gap-10 lg:gap-14">
            <div className="max-w-2xl space-y-5 text-center md:text-left">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brass">
                Cairo, Egypt · IT Manager · Security &amp; AI Engineer · Author
              </p>
              <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-serif font-bold text-ink tracking-tight leading-[1.08]">
                Engineering resilient systems. Crafting books &amp; calm software.
              </h1>
              <p className="text-base sm:text-lg text-moss leading-relaxed">
                I’m <strong className="font-semibold text-ink">Ossama Hashim</strong> — an IT Manager,
                open-source builder, founder of <strong className="font-semibold text-ink">SamoTech</strong>,
                and published author. I work at the intersection of enterprise infrastructure,
                Windows security, AI agent tooling, offline-first Android apps, and independent
                publishing — all unified under <span className="font-mono text-sm text-pine">ossama-hashim.cv</span>.
              </p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-2">
                <a
                  href="#web-tools"
                  className="inline-flex min-h-11 items-center gap-2 px-5 py-3 rounded-xl bg-pine hover:bg-pine-deep text-white font-semibold text-sm shadow-sm transition-colors"
                >
                  <Globe size={17} />
                  <span>Explore Web Tools</span>
                  <ArrowRight size={15} />
                </a>
                <a
                  href="#apps"
                  className="inline-flex min-h-11 items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-parchment text-ink font-semibold text-sm border border-line shadow-xs transition-colors"
                >
                  <Smartphone size={17} className="text-leaf" />
                  <span>SamoTech Apps</span>
                </a>
                <a
                  href="#books"
                  className="inline-flex min-h-11 items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-parchment text-ink font-semibold text-sm border border-line shadow-xs transition-colors"
                >
                  <BookOpen size={17} className="text-brass" />
                  <span>10 Books</span>
                </a>
              </div>
            </div>

            <div className="shrink-0">
              <div className="relative w-44 h-44 sm:w-56 sm:h-56 lg:w-64 lg:h-64 rounded-[28px] bg-gradient-to-br from-pine via-leaf to-brass p-1.5 shadow-xl">
                <picture>
                  <source
                    type="image/webp"
                    srcSet="/author-photo-320.webp 320w, /author-photo-592.webp 592w"
                    sizes="(min-width: 1024px) 256px, (min-width: 640px) 224px, 176px"
                  />
                  <img
                    src="/author-photo.jpg"
                    alt="Ossama Hashim — IT Manager, Security & AI Engineer, Android Developer & Author"
                    width="592"
                    height="592"
                    fetchPriority="high"
                    className="w-full h-full object-cover rounded-[22px]"
                  />
                </picture>
              </div>
            </div>
          </div>

          {/* Proof Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pt-2 border-t border-line">
            {PROOF_STATS.map((stat) => (
              <a
                key={stat.label}
                href={stat.href}
                target={stat.external ? '_blank' : undefined}
                rel={stat.external ? 'noopener noreferrer' : undefined}
                className="group bg-white/85 hover:bg-white rounded-2xl p-4 sm:p-5 border border-line/80 hover:border-brass/70 transition-colors flex flex-col justify-between"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-serif text-3xl sm:text-4xl font-bold text-pine tabular-nums">
                    {stat.value}
                  </span>
                  {stat.external ? (
                    <ExternalLink
                      size={14}
                      className="text-moss group-hover:text-brass transition-colors"
                    />
                  ) : (
                    <ArrowRight
                      size={14}
                      className="text-moss group-hover:text-brass transition-colors"
                    />
                  )}
                </div>
                <p className="font-semibold text-sm text-ink mt-2">{stat.label}</p>
                <p className="text-xs text-moss mt-0.5">{stat.detail}</p>
              </a>
            ))}
          </div>
        </section>

        {/* 2. ABOUT & FOUR CORE DOMAINS */}
        <section
          id="about"
          className="scroll-mt-24 bg-white rounded-3xl p-7 sm:p-11 border border-line/80 shadow-xs space-y-10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brass">
                Biography &amp; Focus
              </p>
              <h2 className="text-3xl sm:text-4xl font-serif font-bold text-ink tracking-tight leading-tight">
                Most of what I build starts with a real problem I ran into myself.
              </h2>
            </div>
            <div className="lg:col-span-7 space-y-4 text-moss leading-relaxed">
              <p className="text-base sm:text-lg text-ink">
                Based in Cairo, Egypt, I lead IT operations and engineer practical systems across
                network security, Windows governance, AI agents, and consumer mobile software under
                my independent studio, <strong className="font-semibold text-pine">SamoTech</strong>.
              </p>
              <p className="text-sm sm:text-base">
                Whether it is a read-only PowerShell security auditor published to the{' '}
                <strong className="font-medium text-ink">PowerShell Gallery</strong>, a compact
                multi-agent protocol on <strong className="font-medium text-ink">PyPI</strong>, a
                75,000-station global radio atlas, an offline Android coloring studio on{' '}
                <strong className="font-medium text-ink">Google Play</strong>, or a psychological
                thriller on <strong className="font-medium text-ink">Amazon</strong> — my bar is
                the same: make it clear, privacy-respecting, fast, and genuinely useful.
              </p>
              <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-sm font-semibold">
                <a
                  href="https://github.com/SamoTech"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>GitHub (@SamoTech)</span>
                  <ExternalLink size={13} />
                </a>
                <a
                  href="https://www.linkedin.com/in/ossamahashim/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>LinkedIn</span>
                  <ExternalLink size={13} />
                </a>
                <a
                  href="https://www.amazon.com/author/ossama.hashim"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>Amazon Author</span>
                  <ExternalLink size={13} />
                </a>
                <a
                  href="/samotech/"
                  className="text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>SamoTech Portal</span>
                  <ArrowRight size={13} />
                </a>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-6 border-t border-line-soft">
            {DOMAIN_PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="rounded-2xl bg-cream/75 border border-line-soft p-6 space-y-3"
              >
                <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-brass">
                  {pillar.subtitle}
                </p>
                <h3 className="text-xl font-serif font-bold text-ink">{pillar.title}</h3>
                <p className="text-sm text-moss leading-relaxed">{pillar.description}</p>
                <ul className="pt-1 space-y-1.5 text-xs font-medium text-ink">
                  {pillar.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-brass shrink-0" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 3. FEATURED FLAGSHIP SPOTLIGHT (3 PILLARS) */}
        <section id="featured" className="scroll-mt-24 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brass">
                Start Here
              </p>
              <h2 className="text-3xl sm:text-4xl font-serif font-bold text-ink tracking-tight mt-1">
                Flagship Work Across Engineering, Apps &amp; Books
              </h2>
            </div>
            <p className="text-moss text-sm max-w-sm">
              Three representative starting points — one from security engineering, one from Android, and one from publishing.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Flagship 1: PolicyForge */}
            <article className="bg-white rounded-2xl border border-line/80 shadow-xs overflow-hidden flex flex-col hover:border-brass/70 transition-colors">
              <div className="aspect-[4/3] bg-pine text-cream p-6 flex flex-col justify-between relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-brass-bright">
                    Security Platform · #1 Repo
                  </span>
                  <ShieldCheck size={20} className="text-brass-bright" />
                </div>
                <div className="space-y-1.5">
                  <p className="font-serif text-2xl font-bold text-white">PolicyForge</p>
                  <p className="text-xs text-cream/80 font-mono">
                    232 Baselines · GPO · Intune · MITRE ATT&amp;CK
                  </p>
                </div>
                <span className="text-[11px] font-mono text-cream/75">
                  PowerShell Gallery: PolicyForge-Audit v1.3.0
                </span>
              </div>
              <div className="p-6 flex flex-col gap-3 grow">
                <h3 className="text-xl font-serif font-bold text-ink">
                  Windows Security Policy Intelligence
                </h3>
                <p className="text-moss text-sm leading-relaxed grow">
                  Search 232 Windows hardening baselines with Registry keys, PowerShell scripts, rollback exports, and Intune OMA-URIs.
                </p>
                <a
                  href="/tools/policyforge/"
                  className="inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-pine hover:bg-pine-deep text-white text-sm font-semibold transition-colors"
                >
                  <span>Open PolicyForge</span>
                  <ArrowRight size={15} />
                </a>
                <a
                  href="https://www.powershellgallery.com/packages/PolicyForge-Audit/1.3.0"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>PowerShell Gallery (v1.3.0)</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </article>

            {/* Flagship 2: Mandala Art */}
            <article className="bg-white rounded-2xl border border-line/80 shadow-xs overflow-hidden flex flex-col hover:border-brass/70 transition-colors">
              <img
                src="/apps/mandala-shot-04.jpg"
                alt="Mandala Art coloring editor showing a fully colored mandala"
                width="1440"
                height="2560"
                loading="lazy"
                decoding="async"
                className="w-full aspect-[4/3] object-cover object-top"
              />
              <div className="p-6 flex flex-col gap-3 grow">
                <h3 className="text-xl font-serif font-bold text-ink">
                  Mandala Art: Color Book
                </h3>
                <p className="text-moss text-sm leading-relaxed grow">
                  Mindful offline-first Android coloring studio with Studio symmetry builder, timelapse video export for Reels/Shorts, and Zen Mode.
                </p>
                <a
                  href="https://play.google.com/store/apps/details?id=com.samotech.mandalaart"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-pine hover:bg-pine-deep text-white text-sm font-semibold transition-colors"
                >
                  <span>Get it on Google Play</span>
                  <ExternalLink size={14} />
                </a>
                <a
                  href="/apps/mandala-art/"
                  className="text-xs font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>Explore App Portal &amp; Privacy</span>
                  <ArrowRight size={12} />
                </a>
              </div>
            </article>

            {/* Flagship 3: Claude Skills for Small Business */}
            <article className="bg-white rounded-2xl border border-line/80 shadow-xs overflow-hidden flex flex-col hover:border-brass/70 transition-colors">
              <div className="aspect-[4/3] bg-parchment border-b border-line p-5 flex items-center gap-4">
                <picture className="w-24 sm:w-28 shrink-0">
                  <source srcSet="/covers/Claude-Skills-for-Small-Business-thumb.webp" type="image/webp" />
                  <img
                    src="/covers/Claude-Skills-for-Small-Business-thumb.jpg"
                    alt="Cover of Claude Skills for Small Business by Ossama Hashim"
                    width="112"
                    height="179"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto rounded-lg shadow-sm border border-line object-cover"
                  />
                </picture>
                <div className="flex flex-col justify-between gap-2 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-brass font-semibold">
                      AI Book · 60 Skills
                    </span>
                    <Sparkles size={18} className="text-pine shrink-0" />
                  </div>
                  <p className="font-serif text-xl font-bold text-ink leading-tight">
                    Claude Skills for Small Business
                  </p>
                  <p className="text-xs text-moss font-mono">
                    60 SKILL.md ZIPs · Worked Examples · 90s QA
                  </p>
                </div>
              </div>
              <div className="p-6 flex flex-col gap-3 grow">
                <h3 className="text-xl font-serif font-bold text-ink">
                  60 Ready-to-Install SKILL.md Packages
                </h3>
                <p className="text-moss text-sm leading-relaxed grow">
                  60 zero-code SKILL.md workflows with worked examples, failure repairs, 90-second QA checklists, safe test fixtures, and Claude Free support (availability and usage limits vary).
                </p>
                <a
                  href="/books/claude-skills-for-small-business/"
                  className="inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brass hover:bg-brass-bright text-white text-sm font-semibold transition-colors"
                >
                  <span>Explore Book &amp; 60 Skills</span>
                  <ArrowRight size={15} />
                </a>
                <a
                  href="/downloads/ALL-60-CLAUDE-SKILLS.zip"
                  download
                  className="text-xs font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>Download 60 Free Skills (.zip)</span>
                  <Download size={12} />
                </a>
              </div>
            </article>
          </div>
        </section>

        {/* 4. UNIFIED WEB PLATFORMS */}
        <section
          id="web-tools"
          className="deferred-section scroll-mt-24 space-y-8"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-2 text-brass font-semibold text-xs uppercase tracking-[0.16em]">
                <Globe size={15} />
                <span>Unified Web Ecosystem</span>
              </p>
              <h2 className="text-3xl sm:text-4xl font-serif font-bold text-ink tracking-tight mt-1.5">
                Live Web Tools on ossama-hashim.cv
              </h2>
            </div>
            <p className="text-moss text-sm max-w-md leading-relaxed">
              Four independent interactive platforms — covering security baselines, live global radio, open-source discovery, and Amazon KDP publishing — unified under one fast edge domain.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {WEB_TOOLS.map((tool) => (
              <article
                key={tool.name}
                className="bg-white rounded-2xl p-6 sm:p-7 border border-line/80 shadow-xs flex flex-col justify-between gap-5 hover:border-brass/70 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xl font-serif font-bold text-ink">{tool.name}</h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-mono font-medium">
                      {tool.tag}
                    </span>
                  </div>
                  <p className="text-moss text-sm leading-relaxed">{tool.description}</p>
                </div>
                <div className="pt-4 border-t border-line-soft flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono text-moss">{tool.path}</span>
                    {tool.repoUrl && (
                      <a
                        href={tool.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`View ${tool.name} source code on GitHub`}
                        className="text-xs font-semibold text-moss hover:text-pine inline-flex items-center gap-1 py-1.5"
                      >
                        <Github size={12} />
                        <span>Source</span>
                      </a>
                    )}
                  </div>
                  <a
                    href={tool.path}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-pine transition-colors"
                  >
                    <span>{tool.cta}</span>
                    <ArrowRight size={14} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 5. SAMOTECH ANDROID STUDIO */}
        <section id="apps" className="deferred-section scroll-mt-24 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-2 text-brass font-semibold text-xs uppercase tracking-[0.16em]">
                <Smartphone size={15} />
                <span>SamoTech Android Studio</span>
              </p>
              <h2 className="text-3xl sm:text-4xl font-serif font-bold text-ink tracking-tight mt-1.5">
                Android Apps &amp; Consumer Products
              </h2>
            </div>
            <p className="text-moss text-sm max-w-md leading-relaxed">
              Offline-first, mindful, and high-performance mobile apps — backed by transparent privacy policies and a unified Play compliance hub.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {ANDROID_APPS.map((app) => (
              <article
                key={app.name}
                className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs flex flex-col justify-between gap-5 hover:border-brass/70 transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-lg font-serif font-bold text-ink leading-snug">
                        {app.name}
                      </h3>
                      <p className="mt-1 text-xs font-mono text-brass font-medium">
                        {app.version} · {app.status}
                      </p>
                    </div>
                    {app.iconSrc ? (
                      <img
                        src={app.iconSrc}
                        alt={`${app.name} icon`}
                        width="44"
                        height="44"
                        loading="lazy"
                        decoding="async"
                        className="w-11 h-11 rounded-xl shrink-0 border border-line-soft"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-parchment text-pine flex items-center justify-center shrink-0">
                        {app.iconKind === 'download' && <Download size={20} />}
                        {app.iconKind === 'terminal' && <Terminal size={20} />}
                        {app.iconKind === 'globe' && <Globe size={20} />}
                      </div>
                    )}
                  </div>
                  <p className="text-moss text-sm leading-relaxed">{app.description}</p>
                </div>

                <div className="pt-4 border-t border-line-soft flex items-center justify-between gap-2">
                  {app.portalHref !== app.primaryHref && <a
                    href={app.portalHref}
                    aria-label={`${app.portalLabel} — ${app.name}`}
                    className="text-xs font-semibold text-moss hover:text-pine transition-colors py-1.5"
                  >
                    {app.portalLabel}
                  </a>}
                  <a
                    href={app.primaryHref}
                    target={app.primaryExternal ? '_blank' : undefined}
                    rel={app.primaryExternal ? 'noopener noreferrer' : undefined}
                    aria-label={`${app.primaryLabel} — ${app.name}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine transition-colors shrink-0 py-1.5"
                  >
                    <span>{app.primaryLabel}</span>
                    {app.primaryExternal ? (
                      <ExternalLink size={12} />
                    ) : (
                      <ArrowRight size={12} />
                    )}
                  </a>
                </div>
              </article>
            ))}
          </div>

          <div className="bg-parchment border border-line rounded-2xl px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-ink font-medium text-center sm:text-left">
              Looking for release notes, internal testing invitations, <code className="font-mono text-xs">app-ads.txt</code>, or Play compliance links?
            </p>
            <a
              href="/samotech/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pine hover:bg-pine-deep text-white text-xs font-semibold transition-colors shrink-0"
            >
              <span>Open SamoTech Hub</span>
              <ArrowRight size={13} />
            </a>
          </div>
        </section>

        {/* 6. FILTERABLE BOOKS CATALOG & FREE SAMPLES */}
        <BookCatalog />

        {/* 7. GITHUB LIVE STATS + PACKAGES & UPSTREAM IMPACT */}
        <GitHubStats />

        <section
          id="projects"
          className="deferred-section scroll-mt-24 space-y-10"
        >
          {/* Published Packages & Upstream Contributions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-line/80 shadow-xs space-y-5">
              <div className="flex items-center gap-2 text-brass font-semibold text-xs uppercase tracking-[0.16em]">
                <Package size={15} />
                <span>Published Packages &amp; Marketplace Releases</span>
              </div>
              <div className="space-y-4">
                {PUBLISHED_PACKAGES.map((pkg) => (
                  <div
                    key={pkg.name}
                    className="border-b border-line-soft last:border-0 pb-4 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-parchment text-pine font-semibold">
                          {pkg.registry}
                        </span>
                        <a
                          href={pkg.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-sm font-bold text-ink hover:text-leaf inline-flex items-center gap-1"
                        >
                          <span>{pkg.name}</span>
                          <ExternalLink size={12} />
                        </a>
                        <span className="text-xs font-mono text-moss">{pkg.version}</span>
                      </div>
                      <p className="text-sm text-moss leading-relaxed">{pkg.summary}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-3xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <div className="flex items-center gap-2 text-brass font-semibold text-xs uppercase tracking-[0.16em]">
                  <GitPullRequest size={15} />
                  <span>Upstream Open-Source PRs</span>
                </div>
                <div className="space-y-4">
                  {UPSTREAM_CONTRIBUTIONS.map((item) => (
                    <div
                      key={item.project}
                      className="border-b border-line-soft last:border-0 pb-4 last:pb-0 space-y-1"
                    >
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-serif font-bold text-ink hover:text-leaf inline-flex items-center gap-1.5 py-1.5"
                      >
                        <span>{item.project}</span>
                        <ExternalLink size={12} />
                      </a>
                      <p className="text-sm text-moss leading-relaxed">{item.summary}</p>
                    </div>
                  ))}
                </div>
              </div>

              <a
                href="https://github.com/pulls?q=is%3Apr+author%3ASamoTech+is%3Amerged+-user%3ASamoTech"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-leaf hover:text-pine"
              >
                <span>Browse all merged upstream PRs on GitHub</span>
                <ExternalLink size={12} />
              </a>
            </div>
          </div>

          {/* Selected Open Source Tools Grid */}
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-2 text-brass font-semibold text-xs uppercase tracking-[0.16em]">
                  <Code2 size={15} />
                  <span>Selected Repositories</span>
                </p>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight mt-1">
                  More Open-Source Infrastructure &amp; AI Projects
                </h2>
              </div>
              <a
                href="https://github.com/SamoTech?tab=repositories"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
              >
                <span>All 50 repositories</span>
                <ExternalLink size={13} />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {OPEN_SOURCE_HIGHLIGHTS.map((proj) => (
                <div
                  key={proj.name}
                  className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs flex flex-col justify-between gap-4 hover:border-brass/70 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-mono font-bold text-sm text-ink">{proj.name}</h3>
                      <Github size={16} className="text-moss shrink-0" />
                    </div>
                    <p className="text-moss text-sm leading-relaxed">{proj.desc}</p>
                  </div>
                  <div className="pt-3 border-t border-line-soft flex items-center gap-4 text-xs font-semibold">
                    {proj.liveHref && (
                      <>
                        <a
                          href={proj.liveHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${proj.name} live tool`}
                          className="text-leaf hover:text-pine inline-flex items-center gap-1 py-2"
                        >
                          <span>Live Tool</span>
                          <ExternalLink size={12} />
                        </a>
                        <span className="text-line" aria-hidden="true">·</span>
                      </>
                    )}
                    <a
                      href={proj.repoHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View ${proj.name} repository on GitHub`}
                      className="text-leaf hover:text-pine inline-flex items-center gap-1 py-2"
                    >
                      <span>GitHub</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 8. NATIVE ACCESSIBLE FAQ ACCORDION */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="deferred-section scroll-mt-24 bg-white rounded-3xl p-7 sm:p-11 border border-line/80 shadow-xs space-y-6"
        >
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brass">
              Quick Answers
            </p>
            <h2
              id="faq-heading"
              className="text-3xl font-serif font-bold text-ink tracking-tight"
            >
              Frequently Asked Questions
            </h2>
          </div>

          <div className="faq-accordion">
            {FAQ_ITEMS.map((item, idx) => (
              <details key={item.q} open={idx === 0}>
                <summary>{item.q}</summary>
                <div className="pb-5 ps-5 text-sm sm:text-base text-moss leading-relaxed">
                  {item.a}
                </div>
              </details>
            ))}
          </div>
        </section>

        {/* 9. CONTACT, COLLABORATION & CHANNELS */}
        <section
          id="contact"
          className="deferred-section scroll-mt-24 bg-white rounded-3xl p-7 sm:p-11 border border-line/80 shadow-xs space-y-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-2 text-brass font-semibold text-xs uppercase tracking-[0.16em]">
                <Mail size={15} />
                <span>Get in Touch</span>
              </p>
              <h2 className="text-3xl sm:text-4xl font-serif font-bold text-ink tracking-tight mt-1.5">
                Contact, Collaboration &amp; Sponsorship
              </h2>
            </div>
            <a
              href="https://github.com/sponsors/SamoTech"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-parchment hover:bg-line/40 border border-line text-ink text-sm font-semibold transition-colors shrink-0"
            >
              <Heart size={15} className="text-brass" />
              <span>Sponsor Open-Source Work</span>
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-5">
              {[
                {
                  label: 'General, IT & Security Consulting',
                  email: 'contact@ossama-hashim.cv',
                  note: 'For IT/security consulting, partnerships, and general inquiries.',
                },
                {
                  label: 'SamoTech Apps & Technical Support',
                  email: 'support@ossama-hashim.cv',
                  note: 'For Android apps, web tools, privacy, and technical support.',
                },
                {
                  label: 'Author & Publishing Inquiries',
                  email: 'books@ossama-hashim.cv',
                  note: 'For Claude Skills for Small Business, book rights, and press.',
                },
              ].map((entry) => {
                const isCopied = copiedEmail === entry.email;
                return (
                  <div
                    key={entry.email}
                    className="rounded-2xl bg-cream border border-line-soft p-5 space-y-2"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-brass">
                      {entry.label}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <a
                        href={`mailto:${entry.email}`}
                        className="text-base sm:text-lg font-mono font-semibold text-ink hover:text-leaf break-all"
                      >
                        {entry.email}
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyEmail(entry.email)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-parchment border border-line text-xs font-semibold text-ink transition-colors cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check size={13} className="text-leaf" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={13} className="text-moss" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-moss">{entry.note}</p>
                  </div>
                );
              })}

              <div className="rounded-2xl bg-cream border border-line-soft p-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-brass">
                    All-in-One Bio Links
                  </p>
                  <p className="text-sm font-mono text-ink mt-0.5">ossama-hashim.cv/links/</p>
                </div>
                <a
                  href="/links/"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-pine hover:bg-pine-deep text-white text-xs font-semibold transition-colors shrink-0"
                >
                  <span>Open Links</span>
                  <ArrowRight size={13} />
                </a>
              </div>
              <span className="sr-only" aria-live="polite">
                {copiedEmail ? `${copiedEmail} copied to clipboard.` : ''}
              </span>
            </div>

            <div className="bg-cream p-6 rounded-2xl border border-line-soft space-y-4">
              <h3 className="font-serif text-lg font-bold text-ink">Connect Online</h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  ['GitHub', 'https://github.com/SamoTech', Github],
                  ['LinkedIn', 'https://www.linkedin.com/in/ossamahashim/', Linkedin],
                  ['YouTube', 'https://www.youtube.com/@OssamaHashimAudio', Youtube],
                  ['Goodreads', 'https://www.goodreads.com/author/show/73207591.Ossama_Hashim', BookOpen],
                  ['Instagram', 'https://www.instagram.com/ossama.hashim', Instagram],
                  ['X (Twitter)', 'https://x.com/OssamaHashim', Globe],
                  ['Threads', 'https://www.threads.com/@ossam.hashim', Globe],
                  ['TikTok', 'https://www.tiktok.com/@ossamahashimbooks', Globe],
                  ['Pinterest', 'https://www.pinterest.com/ossamahashimbooks', Globe],
                  ['Telegram', 'https://t.me/OssamaHashim', Globe],
                ].map(([label, href, Icon]) => {
                  const IconComp = Icon as typeof Globe;
                  return (
                    <li key={label as string}>
                      <a
                        href={href as string}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-white/75 hover:bg-white border border-line-soft hover:border-brass/60 transition-colors text-ink hover:text-leaf font-medium text-sm"
                      >
                        <IconComp size={16} className="text-pine shrink-0" />
                        <span className="truncate">{label as string}</span>
                        <ExternalLink size={12} className="ml-auto text-moss shrink-0" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>
      </main>

      {/* Editorial Multi-Column Footer */}
      <footer className="bg-pine text-cream/85 border-t border-brass/40 mt-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
            <div className="space-y-3">
              <p className="font-serif text-lg font-bold text-white">Ossama Hashim</p>
              <p className="text-xs text-cream/75 leading-relaxed">
                IT Manager, security &amp; AI systems engineer, founder of SamoTech, and published author — Cairo, Egypt.
              </p>
              <p className="font-mono text-xs text-brass-bright">ossama-hashim.cv</p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-brass-bright">
                Web Tools
              </p>
              <ul className="space-y-0.5 text-xs">
                <li><a href="/tools/policyforge/" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">PolicyForge</a></li>
                <li><a href="/tools/radio/" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">Radio Atlas</a></li>
                <li><a href="/tools/repo-registry/" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">RepoSource Registry</a></li>
                <li><a href="/tools/kdp-cover-fixer/" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">KDP Cover Fixer &amp; Academy</a></li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-brass-bright">
                Apps &amp; Studio
              </p>
              <ul className="space-y-0.5 text-xs">
                <li><a href="/apps/mandala-art/" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">Mandala Art: Color Book</a></li>
                <li><a href="/apps/keep-or-cancel/" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">Keep or Cancel</a></li>
                <li><a href="/apps/pricehub/" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">PriceHub Egypt</a></li>
                <li><a href="/samotech/" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">SamoTech Compliance Hub</a></li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-brass-bright">
                Resources
              </p>
              <ul className="space-y-0.5 text-xs">
                <li><a href="/links/" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">All Book &amp; Social Links</a></li>
                <li><a href="/downloads/ALL-60-CLAUDE-SKILLS.zip" download className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">60 Free Claude Skills (.zip)</a></li>
                <li><a href="/privacy/" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">Privacy Policy</a></li>
                <li><a href="/terms/" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">Terms of Use</a></li>
                <li><a href="/sitemap.xml" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">Unified Sitemap Index</a></li>
                <li className="flex items-center gap-3"><a href="/ads.txt" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">ads.txt</a> <span aria-hidden="true">·</span> <a href="/app-ads.txt" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">app-ads.txt</a></li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-cream/15 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-cream/85">
            <p>© {new Date().getFullYear()} Ossama Hashim · SamoTech. All rights reserved.</p>
            <p className="flex flex-wrap items-center gap-4">
              <a href="/privacy/" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">Privacy Policy</a>
              <span aria-hidden="true">·</span>
              <a href="/terms/" className="inline-flex items-center min-h-[32px] py-1.5 hover:text-white">Terms of Use</a>
              <span aria-hidden="true">·</span>
              <span className="font-mono">IT Manager · Security &amp; AI Engineer · Author</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
