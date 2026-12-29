/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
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
  BookMarked,
  Terminal,
  FileText,
  Download
} from 'lucide-react';
import GitHubStats from './components/GitHubStats';

export default function App() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-cream text-ink font-sans selection:bg-brass selection:text-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:bg-pine focus:text-white focus:px-4 focus:py-2">Skip to content</a>
      {/* Top Navigation */}
      <header className="sticky top-0 z-50 bg-cream/85 backdrop-blur-md border-b border-line/80 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <a href="#" className="font-bold text-lg text-ink tracking-tight flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-pine text-white flex items-center justify-center font-mono text-sm shadow-xs">OH</span>
            <span>Ossama Hashim</span>
          </a>

          {/* Desktop Nav */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-sm font-medium text-moss">
            <a href="#books" className="hover:text-leaf transition-colors">Books</a>
            <a href="#apps" className="hover:text-leaf transition-colors">Apps</a>
            <a href="#web-tools" className="hover:text-leaf transition-colors">Web Tools</a>
            <a href="#free-samples" className="hover:text-leaf transition-colors">Free Samples</a>
            <a href="/samotech" className="hover:text-leaf transition-colors">SamoTech</a>
            <a href="/links/" className="hover:text-leaf transition-colors">All Links</a>
          </nav>

          {/* Mobile Menu Button */}
          <button 
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-moss hover:bg-parchment transition-colors"
            aria-label="Toggle Menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-line px-4 pt-2 pb-6 space-y-3 shadow-lg">
            <a href="#books" onClick={() => setMobileMenuOpen(false)} className="block py-3 text-ink hover:text-leaf font-medium border-b border-line-soft">Books</a>
            <a href="#apps" onClick={() => setMobileMenuOpen(false)} className="block py-3 text-ink hover:text-leaf font-medium border-b border-line-soft">Apps</a>
            <a href="#web-tools" onClick={() => setMobileMenuOpen(false)} className="block py-3 text-ink hover:text-leaf font-medium border-b border-line-soft">Web Tools</a>
            <a href="#free-samples" onClick={() => setMobileMenuOpen(false)} className="block py-3 text-ink hover:text-leaf font-medium border-b border-line-soft">Free Samples</a>
            <a href="/samotech" onClick={() => setMobileMenuOpen(false)} className="block py-3 text-ink hover:text-leaf font-medium border-b border-line-soft">SamoTech Studio</a>
            <a href="/links/" onClick={() => setMobileMenuOpen(false)} className="block py-3 text-ink hover:text-leaf font-medium">All Links</a>
          </div>
        )}
      </header>

      <main id="main" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-24 py-12">
        {/* 1. HERO SECTION */}
        <section className="pt-6 pb-2 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-8">
          <div className="max-w-2xl space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-parchment border border-line text-leaf text-xs font-semibold tracking-wide uppercase">
              <span>Ossama Hashim · SamoTech · Cairo, Egypt</span>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-extrabold text-ink tracking-tight leading-tight">
              Books, calm Android apps, and open web tools — all in one hub.
            </h1>
            <p className="text-lg sm:text-xl text-moss font-normal leading-relaxed">
              I’m Ossama Hashim, an author and Android developer from Cairo. Explore thrillers, large-print puzzles, SamoTech Android apps, and free web tools — unified under ossama-hashim.cv.
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-2">
              <a href="#books" className="inline-flex min-h-11 items-center gap-2 px-5 py-3 rounded-xl bg-pine hover:bg-pine-deep text-white font-medium shadow-sm transition-colors">
                <BookOpen size={18} /><span>Browse books</span><ArrowRight size={16} />
              </a>
              <a href="#apps" className="inline-flex min-h-11 items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-parchment text-ink font-medium border border-line shadow-xs transition-colors">
                <Smartphone size={18} /><span>Android apps</span>
              </a>
              <a href="#web-tools" className="inline-flex min-h-11 items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-parchment text-ink font-medium border border-line shadow-xs transition-colors">
                <Globe size={18} /><span>Web tools</span>
              </a>
            </div>
          </div>
          <div className="w-full sm:w-auto flex justify-center">
            <div className="w-40 h-40 sm:w-64 sm:h-64 lg:w-72 lg:h-72 rounded-3xl bg-gradient-to-br from-pine to-leaf p-1.5 shadow-xl">
              <img src="/author-photo.jpg" alt="Ossama Hashim, author and Android developer" width="592" height="592" fetchPriority="high" className="w-full h-full object-cover rounded-[22px]" />
            </div>
          </div>
        </section>

        {/* FEATURED WORK */}
        <section id="featured" className="scroll-mt-24 space-y-8">
          <div>
            <h2 className="text-3xl font-serif font-bold text-ink tracking-tight">Featured work</h2>
            <p className="text-moss mt-2">Start with a free sample, the app, or Chapter 1.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="bg-white rounded-2xl border border-line/80 shadow-xs overflow-hidden flex flex-col">
              <img src="/covers/Number-Search-Puzzle-Book.jpg" alt="Cover of Extra Large Print Number Search Puzzle Book for Seniors" width="850" height="1100" loading="lazy" decoding="async" className="w-full aspect-[4/3] object-cover object-top" />
              <div className="p-6 flex flex-col gap-3 grow">
                <h3 className="text-xl font-serif font-bold text-ink">Large-Print Number Search</h3>
                <p className="text-moss text-sm leading-relaxed grow">Easy-to-read number puzzles. Try two printable puzzles before choosing a volume.</p>
                <a href="https://drive.google.com/file/d/13u4BYn5EnnwkEg5sF5SrxCPDUbpNPyol/view?usp=drivesdk" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2 rounded-xl bg-pine text-white font-medium">Try 2 free puzzles<ExternalLink size={14} /></a>
                <a href="https://www.amazon.com/dp/B0HTYRV9SR" target="_blank" rel="noopener noreferrer" aria-label="View paperback edition of Extra Large Print Number Search Puzzle Book for Seniors on Amazon" className="text-sm font-semibold text-leaf hover:text-pine">View paperback on Amazon</a>
              </div>
            </article>
            <article className="bg-white rounded-2xl border-2 border-purple-300 shadow-xs overflow-hidden flex flex-col">
              <img src="/apps/mandala-shot-04.jpg" alt="Mandala Art coloring editor showing a fully colored mandala" width="1440" height="2560" loading="lazy" decoding="async" className="w-full aspect-[4/3] object-cover object-top" />
              <div className="p-6 flex flex-col gap-3 grow">
                <h3 className="text-xl font-serif font-bold text-ink">Mandala Art: Color Book</h3>
                <p className="text-moss text-sm leading-relaxed grow">Pick a mandala, make it your own, and color at your pace. Free to start, with ads and optional purchases.</p>
                <a href="https://play.google.com/store/apps/details?id=com.samotech.mandalaart" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2 rounded-xl bg-purple-700 text-white font-medium">Get it on Google Play<ExternalLink size={14} /></a>
                <a href="/apps/mandala-art" className="text-sm font-semibold text-purple-700 hover:text-purple-900">Explore Mandala Art</a>
              </div>
            </article>
            <article className="bg-white rounded-2xl border border-line/80 shadow-xs overflow-hidden flex flex-col">
              <img src="/covers/The-Names-Beneath-the-Static.jpg" alt="Cover of The Names Beneath the Static" width="600" height="804" loading="lazy" decoding="async" className="w-full aspect-[4/3] object-cover object-top" />
              <div className="p-6 flex flex-col gap-3 grow">
                <h3 className="text-xl font-serif font-bold text-ink">The Names Beneath the Static</h3>
                <p className="text-moss text-sm leading-relaxed grow">A dead radio frequency crackles back to life with a name. Listen to Chapter 1 before you buy.</p>
                <a href="https://www.youtube.com/watch?v=X3bWQNa-sTo" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2 rounded-xl bg-pine text-white font-medium">Listen to Chapter 1<ExternalLink size={14} /></a>
                <a href="https://www.amazon.com/dp/B0HQWJB8SQ" target="_blank" rel="noopener noreferrer" aria-label="View Kindle edition of The Names Beneath the Static on Amazon" className="text-sm font-semibold text-leaf hover:text-pine">View Kindle edition on Amazon</a>
              </div>
            </article>
          </div>
        </section>

        {/* FREE SAMPLES */}
        <section id="free-samples" className="scroll-mt-24 bg-parchment rounded-3xl p-8 sm:p-10 border border-line shadow-xs space-y-6">
          <div>
            <h2 className="text-3xl font-serif font-bold text-ink tracking-tight">Free samples</h2>
            <p className="text-moss mt-2">Printable files, free to download. No account needed on this site; files open in Google Drive.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl p-6 border border-line-soft flex flex-col gap-3">
              <h3 className="font-serif font-bold text-ink">2 large-print puzzles</h3>
              <p className="text-sm text-moss grow">From Extra Large Print Number Search. Print and try them first.</p>
              <a href="https://drive.google.com/file/d/13u4BYn5EnnwkEg5sF5SrxCPDUbpNPyol/view?usp=drivesdk" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-leaf hover:text-pine">Download puzzle sample<ExternalLink size={14} /></a>
            </div>
            <div className="bg-white rounded-2xl p-6 border border-line-soft flex flex-col gap-3">
              <h3 className="font-serif font-bold text-ink">12 coloring pages</h3>
              <p className="text-sm text-moss grow">Free coloring pages from 3 books, ready to print.</p>
              <a href="https://drive.google.com/file/d/1d-QVzT2xoBsgjVqVCQlUW9LbgLuZVNVr/view?usp=drivesdk" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-leaf hover:text-pine">Download coloring sample<ExternalLink size={14} /></a>
            </div>
            <div className="bg-white rounded-2xl p-6 border border-line-soft flex flex-col gap-3">
              <h3 className="font-serif font-bold text-ink">Chapter 1 audio</h3>
              <p className="text-sm text-moss grow">Listen to Chapter 1 of The Names Beneath the Static (AI narration).</p>
              <a href="https://www.youtube.com/watch?v=X3bWQNa-sTo" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-leaf hover:text-pine">Listen free<ExternalLink size={14} /></a>
            </div>
          </div>
        </section>

        {/* 2. ABOUT SECTION */}
        <section id="about" className="scroll-mt-24 bg-white rounded-3xl p-8 sm:p-12 border border-line/80 shadow-xs">
          <div className="max-w-3xl space-y-6">
            <h2 className="text-3xl font-serif font-bold text-ink tracking-tight">
              Crafting stories and calm Android software
            </h2>
            <p className="text-lg text-ink leading-relaxed font-normal">
              Ossama Hashim is an author and Android developer from Cairo, Egypt. He writes psychological thrillers, children's coloring books, and large-print puzzle books, and builds calm Android apps under the SamoTech studio.
            </p>
            <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
              <a href="https://www.amazon.com/author/ossama.hashim" target="_blank" rel="noopener noreferrer" className="text-leaf hover:text-pine">Amazon Author page</a>
              <a href="https://www.youtube.com/@OssamaHashimAudio" target="_blank" rel="noopener noreferrer" className="text-leaf hover:text-pine">YouTube</a>
              <a href="https://github.com/SamoTech" target="_blank" rel="noopener noreferrer" className="text-leaf hover:text-pine">GitHub</a>
            </p>
          </div>
        </section>

        {/* 4. BOOKS SECTION */}
        <section id="books" className="scroll-mt-24 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-leaf font-semibold text-sm uppercase tracking-wider">
                <BookOpen size={16} />
                <span>Books & Publishing</span>
              </div>
              <h2 className="text-3xl font-serif font-bold text-ink tracking-tight mt-1">
                Published Books
              </h2>
            </div>
            <p className="text-moss text-sm max-w-md">
              Psychological thrillers, imaginative coloring books, and large-print puzzle books for readers of all ages.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Book 1 */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img loading="lazy" decoding="async"
                    src="/covers/The-Names-Beneath-the-Static.jpg"
                    alt="Cover of The Names Beneath the Static"
                    className="w-24 sm:w-28 shrink-0 self-start aspect-[3/4] rounded-xl object-cover shadow-sm"
                  />
                  <div className="min-w-0">
                    <h3 className="text-xl font-serif font-bold text-ink">The Names Beneath the Static</h3>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-medium">Psychological thriller</span>
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-cream border border-line-soft">
                    <span className="text-sm font-medium text-ink">Kindle edition</span>
                    <a 
                      href="https://www.amazon.com/dp/B0HQWJB8SQ" 
                      aria-label="View Kindle edition of The Names Beneath the Static on Amazon"
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine"
                    >
                      <span>View kindle edition on Amazon</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-cream border border-line-soft">
                    <span className="text-sm font-medium text-ink">Paperback edition</span>
                    <a 
                      href="https://www.amazon.com/dp/B0HQWH7TTK" 
                      aria-label="View paperback edition of The Names Beneath the Static on Amazon"
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine"
                    >
                      <span>View paperback on Amazon</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-cream border border-line-soft">
                    <span className="text-sm font-medium text-ink">Chapter 1 — Free listen (AI narration)</span>
                    <a 
                      href="https://www.youtube.com/watch?v=X3bWQNa-sTo" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine whitespace-nowrap"
                    >
                      <span>Listen on YouTube</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Book 2 */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img loading="lazy" decoding="async"
                    src="/covers/Egypt-ABC.jpg"
                    alt="Cover of My First Ancient Egypt ABC & Numbers Adventure"
                    className="w-24 sm:w-28 shrink-0 self-start aspect-[3/4] rounded-xl object-cover shadow-sm"
                  />
                  <div className="min-w-0">
                    <h3 className="text-xl font-serif font-bold text-ink">My First Ancient Egypt ABC & Numbers Adventure</h3>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-medium">Children's book, ages 3-6</span>
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-cream border border-line-soft">
                    <span className="text-sm font-medium text-ink">Paperback edition</span>
                    <a 
                      href="https://www.amazon.com/dp/B0HQD85FLN" 
                      aria-label="View paperback edition of My First Ancient Egypt ABC & Numbers Adventure on Amazon"
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine"
                    >
                      <span>View paperback on Amazon</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Book 3 */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img loading="lazy" decoding="async"
                    src="/covers/Little-Dino-Playtime.jpg"
                    alt="Cover of Little Dino Playtime"
                    className="w-24 sm:w-28 shrink-0 self-start aspect-[3/4] rounded-xl object-cover shadow-sm"
                  />
                  <div className="min-w-0">
                    <h3 className="text-xl font-serif font-bold text-ink">Little Dino Playtime: Big and Easy Dinosaur Coloring Book for Kids Ages 4-8</h3>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-medium">Children's coloring book, ages 4-8</span>
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-cream border border-line-soft">
                    <span className="text-sm font-medium text-ink">Paperback edition</span>
                    <a 
                      href="https://www.amazon.com/dp/B0HP83RCTV" 
                      aria-label="View paperback edition of Little Dino Playtime: Big and Easy Dinosaur Coloring Book for Kids Ages 4-8 on Amazon"
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine"
                    >
                      <span>View paperback on Amazon</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Book 4 */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img loading="lazy" decoding="async"
                    src="/covers/Dinosaur-Coloring-Book.jpg"
                    alt="Cover of Dinosaur Coloring Book for Kids Ages 4-8"
                    className="w-24 sm:w-28 shrink-0 self-start aspect-[3/4] rounded-xl object-cover shadow-sm"
                  />
                  <div className="min-w-0">
                    <h3 className="text-xl font-serif font-bold text-ink">Dinosaur Coloring Book for Kids Ages 4-8</h3>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-medium">Children's coloring book, ages 4-8</span>
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-cream border border-line-soft">
                    <span className="text-sm font-medium text-ink">Paperback edition</span>
                    <a 
                      href="https://www.amazon.com/dp/B0HP7NBD9V" 
                      aria-label="View paperback edition of Dinosaur Coloring Book for Kids Ages 4-8 on Amazon"
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine"
                    >
                      <span>View paperback on Amazon</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Book 5 */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img loading="lazy" decoding="async"
                    src="/covers/Number-Search-Puzzle-Book.jpg"
                    alt="Cover of Extra Large Print Number Search Puzzle Book for Seniors"
                    className="w-24 sm:w-28 shrink-0 self-start aspect-[3/4] rounded-xl object-cover shadow-sm"
                  />
                  <div className="min-w-0">
                    <h3 className="text-xl font-serif font-bold text-ink">Extra Large Print Number Search Puzzle Book for Seniors: 100 Easy-to-Read Number Find Brain Games</h3>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-medium">Large-print puzzle book for seniors</span>
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-cream border border-line-soft">
                    <span className="text-sm font-medium text-ink">Paperback edition</span>
                    <a 
                      href="https://www.amazon.com/dp/B0HTYRV9SR" 
                      aria-label="View paperback edition of Extra Large Print Number Search Puzzle Book for Seniors: 100 Easy-to-Read Number Find Brain Games on Amazon"
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine"
                    >
                      <span>View paperback on Amazon</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-cream border border-line-soft">
                    <span className="text-sm font-medium text-ink">Free sample — try 2 puzzles</span>
                    <a 
                      href="https://drive.google.com/file/d/13u4BYn5EnnwkEg5sF5SrxCPDUbpNPyol/view?usp=drivesdk" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine whitespace-nowrap"
                    >
                      <span>Download PDF</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-cream border border-line-soft">
                    <span className="text-sm font-medium text-ink">Walkthrough — inside the book</span>
                    <a 
                      href="https://youtu.be/HdMiH4YVDV4" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine whitespace-nowrap"
                    >
                      <span>Watch on YouTube</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Book 6 */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img loading="lazy" decoding="async"
                    src="/covers/Number-Search-Volume-2.jpg"
                    alt="Cover of Extra Large Print Number Search Puzzle Book for Seniors: Volume 2"
                    className="w-24 sm:w-28 shrink-0 self-start aspect-[3/4] rounded-xl object-cover shadow-sm"
                  />
                  <div className="min-w-0">
                    <h3 className="text-xl font-serif font-bold text-ink">Extra Large Print Number Search Puzzle Book for Seniors: Volume 2 — 100 All-New Easy-to-Read Number Find Brain Games to Keep Your Mind Sharp</h3>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-medium">Large-print puzzle book for seniors</span>
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-cream border border-line-soft">
                    <span className="text-sm font-medium text-ink">Paperback edition</span>
                    <a 
                      href="https://www.amazon.com/dp/B0HV8HMSSB" 
                      aria-label="View paperback edition of Extra Large Print Number Search Puzzle Book for Seniors: Volume 2 — 100 All-New Easy-to-Read Number Find Brain Games to Keep Your Mind Sharp on Amazon"
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine"
                    >
                      <span>View paperback on Amazon</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Book 7 */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img loading="lazy" decoding="async"
                    src="/covers/Number-Search-Volume-3.jpg"
                    alt="Cover of Extra Large Print Number Search Puzzle Book for Seniors: Volume 3"
                    className="w-24 sm:w-28 shrink-0 self-start aspect-[3/4] rounded-xl object-cover shadow-sm"
                  />
                  <div className="min-w-0">
                  <h3 className="text-xl font-serif font-bold text-ink">Extra Large Print Number Search Puzzle Book for Seniors: Volume 3</h3>
                  <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-medium">Large-print puzzle book for seniors</span>
                </div>
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  100 brand-new number search puzzles — not one grid repeated from Volume 1 or 2. Extra-large print, four levels from easy warm-ups to eight-direction hunts, solutions for every puzzle, and no arithmetic.
                </p>
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-cream border border-line-soft">
                    <span className="text-sm font-medium text-ink">Paperback edition</span>
                    <a
                      href="https://www.amazon.com/dp/B0HW2JN5QJ"
                      aria-label="View paperback edition of Extra Large Print Number Search Puzzle Book for Seniors: Volume 3 on Amazon"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine"
                    >
                      <span>View paperback on Amazon</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Book 8 */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img loading="lazy" decoding="async"
                    src="/covers/Nostalgic-Seasons-Word-Search.jpg"
                    alt="Cover of Nostalgic Seasons Large Print Word Search for Seniors"
                    className="w-24 sm:w-28 shrink-0 self-start aspect-[3/4] rounded-xl object-cover shadow-sm"
                  />
                  <div className="min-w-0">
                  <h3 className="text-xl font-serif font-bold text-ink">Nostalgic Seasons Word Search</h3>
                  <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-medium">Word search puzzle book</span>
                </div>
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  A seasonal word search puzzle book, now live on Amazon.
                </p>
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-cream border border-line-soft">
                    <span className="text-sm font-medium text-ink">Paperback edition</span>
                    <a
                      href="https://www.amazon.com/dp/B0HW8SH6QH"
                      aria-label="View paperback edition of Nostalgic Seasons Word Search on Amazon"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine"
                    >
                      <span>View paperback on Amazon</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Book 9 */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img loading="lazy" decoding="async"
                    src="/covers/Mark-Her-Absent.jpg"
                    alt="Cover of Mark Her Absent: A Folk Horror Novella"
                    className="w-24 sm:w-28 shrink-0 self-start aspect-[3/4] rounded-xl object-cover shadow-sm"
                  />
                  <div className="min-w-0">
                  <h3 className="text-xl font-serif font-bold text-ink">Mark Her Absent: A Folk Horror Novella</h3>
                  <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-medium">Folk horror novella</span>
                </div>
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Five names on the door. One line left blank.
                </p>
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-cream border border-line-soft">
                    <span className="text-sm font-medium text-ink">Kindle edition</span>
                    <a
                      href="https://www.amazon.com/dp/B0HWJYN833"
                      aria-label="View Kindle edition of Mark Her Absent: A Folk Horror Novella on Amazon"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:text-pine"
                    >
                      <span>View kindle edition on Amazon</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-pine border border-pine rounded-2xl p-6 text-center">
            <p className="text-cream font-medium">
              More on Amazon:{' '}
              <a 
                href="https://www.amazon.com/author/ossama.hashim" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-brass-bright underline font-semibold hover:text-cream inline-flex items-center gap-1 ml-1 break-all"
              >
                <span className="min-w-0 break-all">https://www.amazon.com/author/ossama.hashim</span>
                <ExternalLink size={14} />
              </a>
            </p>
          </div>

          <div className="bg-parchment border border-line rounded-2xl p-6 text-center">
            <p className="text-ink font-medium">
              Free coloring pages — 12 pages from 3 books:{' '}
              <a 
                href="https://drive.google.com/file/d/1d-QVzT2xoBsgjVqVCQlUW9LbgLuZVNVr/view?usp=drivesdk" 
                target="_blank" 
                rel="noopener noreferrer"
                className="underline font-semibold hover:text-pine inline-flex items-center gap-1 ml-1"
              >
                <span>Download free (Google Drive)</span>
                <ExternalLink size={14} />
              </a>
            </p>
          </div>
        </section>

        {/* 3. ANDROID APPS SECTION */}
        <section id="apps" className="scroll-mt-24 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-leaf font-semibold text-sm uppercase tracking-wider">
                <Smartphone size={16} />
                <span>Android Apps</span>
              </div>
              <h2 className="text-3xl font-serif font-bold text-ink tracking-tight mt-1">
                SamoTech Android Portfolio
              </h2>
            </div>
            <p className="text-moss text-sm max-w-md">
              High-performance, mindful, and offline-first mobile utilities and creative apps built for Android.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* App 2: Mandala Art */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-serif font-bold text-ink">Mandala Art: Color Book</h3>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-ink text-xs font-mono font-medium">v445.0</span>
                  </div>
                  <img src="/apps/mandala-icon.png" alt="Mandala Art app icon" width="48" height="48" loading="lazy" className="w-12 h-12 rounded-xl shrink-0" />
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Pick a mandala, make it your own, and color at your pace — freely or by number, offline. Free to start, with ads and optional in-app purchases.
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-line-soft flex items-center justify-between">
                <a href="/apps/mandala-art" className="text-xs font-semibold text-leaf hover:text-pine transition-colors">App Portal &amp; Privacy</a>
                <a 
                  href="https://play.google.com/store/apps/details?id=com.samotech.mandalaart" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-pine transition-colors"
                >
                  <span>View on Play Store</span>
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>

            {/* App 7: Keep or Cancel */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-serif font-bold text-ink">Keep or Cancel: Trials &amp; Bills</h3>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-ink text-xs font-mono font-medium">Closed testing</span>
                  </div>
                  <img loading="lazy" decoding="async"
                    src="/apps/keep-or-cancel-icon.svg"
                    alt="Keep or Cancel app icon"
                    className="w-10 h-10 rounded-xl shrink-0"
                  />
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  A reminder before a free trial turns into a bill: alerts 7, 3 and 1 days before, and on the day itself, so you decide to keep or cancel. No account, no ads, no bank login. $4.99 once, free for closed testers while codes last.
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-line-soft flex items-center justify-between">
                <a href="/apps/keep-or-cancel" className="text-xs font-semibold text-leaf hover:text-pine transition-colors">Explore App</a>
                <a
                  href="/apps/keep-or-cancel/testers"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-pine transition-colors"
                >
                  <span>Become a tester</span>
                  <ArrowRight size={14} />
                </a>
              </div>
            </div>

            {/* App: PriceHub Egypt */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-serif font-bold text-ink">PriceHub Egypt</h3>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-ink text-xs font-mono font-medium">43+ Stores · Live</span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-parchment text-leaf flex items-center justify-center shrink-0">
                    <Globe size={20} />
                  </div>
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Compare live Egyptian cash prices in EGP across 43+ verified local stores for phones, laptops, gaming, home appliances, and fashion — updated daily.
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-line-soft flex items-center justify-between">
                <span className="text-xs font-medium text-moss">Web &amp; Mobile</span>
                <a
                  href="/apps/pricehub"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-pine transition-colors"
                >
                  <span>Open PriceHub</span>
                  <ArrowRight size={14} />
                </a>
              </div>
            </div>

            {/* App 1: Luca Download Manager */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-serif font-bold text-ink">Luca Download Manager</h3>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-ink text-xs font-mono font-medium">v25.0</span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-parchment text-leaf flex items-center justify-center shrink-0">
                    <Download size={20} />
                  </div>
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Fast Android download manager: HTTP downloads split into 32 parts, BitTorrent and magnet links, YouTube and HLS video, and a built-in browser that survives crashes.
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-line-soft flex items-center justify-between">
                <a href="/samotech?app=luca-download-manager&page=overview" className="text-xs font-semibold text-leaf hover:text-pine transition-colors">Release Notes &amp; Legal</a>
                <a 
                  href="https://play.google.com/store/apps/details?id=com.samotech.Lucadownloadmanager" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-pine transition-colors"
                >
                  <span>View on Play Store</span>
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>

            {/* App 3: SamoTech Multi Model Chat */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-serif font-bold text-ink">SamoTech Multi Model Chat</h3>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-ink text-xs font-mono font-medium">v2.5</span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-parchment text-pine flex items-center justify-center shrink-0">
                    <Terminal size={20} />
                  </div>
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Free AI studio for Android that talks to several AI providers in one place. Switch models mid-chat, run a 3-agent pipeline or compare two models side by side, code in a live sandbox, and back up chats as JSON. Voice and photo input included.
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-line-soft flex items-center justify-between">
                <a href="/samotech?app=samotech-multi-model-chat&page=overview" className="text-xs font-semibold text-leaf hover:text-pine transition-colors">Release Notes &amp; Legal</a>
                <a 
                  href="https://play.google.com/store/apps/details?id=com.samotech.samotechmultimodelchat" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-pine transition-colors"
                >
                  <span>View on Play Store</span>
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>

            {/* App 4: Egypt Travel Guide */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-serif font-bold text-ink">Egypt Travel Guide</h3>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-parchment text-ink text-xs font-mono font-medium">v3.0</span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-parchment text-pine flex items-center justify-center shrink-0">
                    <Globe size={20} />
                  </div>
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Offline-first Android travel companion for Egypt: 10 regions, 45 verified attractions across all 7 UNESCO World Heritage Sites, a custom explorer map, day-by-day trip planner, explorer passport, and an AI guide in 12 languages.
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-line-soft flex items-center justify-between">
                <a href="/samotech?app=egypt-travel-guide&page=overview" className="text-xs font-semibold text-leaf hover:text-pine transition-colors">Release Notes &amp; Legal</a>
                <a 
                  href="https://play.google.com/store/apps/details?id=com.samotech.museum" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-pine transition-colors"
                >
                  <span>View on Play Store</span>
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>

          </div>

          <div className="bg-parchment border border-line rounded-2xl p-6 text-center">
            <p className="text-ink font-medium">
              All SamoTech releases, internal testing opt-in links &amp; Play compliance portals:{' '}
              <a
                href="/samotech"
                className="underline font-semibold text-leaf hover:text-pine inline-flex items-center gap-1 ml-1"
              >
                <span>Open SamoTech Hub</span>
                <ArrowRight size={14} />
              </a>
            </p>
          </div>
        </section>

        {/* 3b. UNIFIED WEB TOOLS & PLATFORMS SECTION */}
        <section id="web-tools" className="scroll-mt-24 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-leaf font-semibold text-sm uppercase tracking-wider">
                <Globe size={16} />
                <span>Unified Web Tools</span>
              </div>
              <h2 className="text-3xl font-serif font-bold text-ink tracking-tight mt-1">
                Free Web Tools on ossama-hashim.cv
              </h2>
            </div>
            <p className="text-moss text-sm max-w-md">
              Interactive tools for security engineering, open-source discovery, Amazon KDP publishing, and global radio — all hosted under one domain.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-serif font-bold text-ink">Radio Atlas</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-mono font-medium">75,000+ stations</span>
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Live Arabic &amp; global radio directory, Quran stations, FM broadcasts, and online SDR receivers with country, genre, and language browsing.
                </p>
              </div>
              <div className="pt-5 mt-5 border-t border-line-soft flex items-center justify-between">
                <span className="text-xs font-mono text-moss">/tools/radio</span>
                <a href="/tools/radio" className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-pine transition-colors">
                  <span>Open Radio Atlas</span>
                  <ArrowRight size={14} />
                </a>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-serif font-bold text-ink">PolicyForge</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-mono font-medium">232 baselines</span>
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Windows security policy intelligence: search Group Policy, Registry, PowerShell, Intune OMA-URIs, compliance mappings, and MITRE ATT&amp;CK techniques.
                </p>
              </div>
              <div className="pt-5 mt-5 border-t border-line-soft flex items-center justify-between">
                <span className="text-xs font-mono text-moss">/tools/policyforge</span>
                <a href="/tools/policyforge" className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-pine transition-colors">
                  <span>Open PolicyForge</span>
                  <ArrowRight size={14} />
                </a>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-serif font-bold text-ink">RepoSource Registry</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-mono font-medium">Open dataset</span>
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Open, machine-readable GitHub repository discovery portal with documented provenance, daily editions, and searchable momentum rankings.
                </p>
              </div>
              <div className="pt-5 mt-5 border-t border-line-soft flex items-center justify-between">
                <span className="text-xs font-mono text-moss">/tools/repo-registry</span>
                <a href="/tools/repo-registry" className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-pine transition-colors">
                  <span>Open RepoSource</span>
                  <ArrowRight size={14} />
                </a>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-serif font-bold text-ink">KDP Cover Fixer &amp; Academy</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-parchment text-pine text-xs font-mono font-medium">Free KDP tool</span>
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Step-by-step Amazon KDP publishing academy and cover fixer utility for trim sizes, bleed margins, and print-ready paperback covers.
                </p>
              </div>
              <div className="pt-5 mt-5 border-t border-line-soft flex items-center justify-between">
                <span className="text-xs font-mono text-moss">/tools/kdp-cover-fixer</span>
                <a href="/tools/kdp-cover-fixer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-pine transition-colors">
                  <span>Open KDP Cover Fixer</span>
                  <ArrowRight size={14} />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 4b. GITHUB STATS SECTION (live from the GitHub API) */}
        <GitHubStats />

        {/* 5. OPEN SOURCE PROJECTS SECTION */}
        <section id="projects" className="scroll-mt-24 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-leaf font-semibold text-sm uppercase tracking-wider">
                <Code2 size={16} />
                <span>Open Source</span>
              </div>
              <h2 className="text-3xl font-serif font-bold text-ink tracking-tight mt-1">
                Open Source Projects
              </h2>
            </div>
            <p className="text-moss text-sm max-w-md">
              Tools, protocols, AI registries, and media players published under SamoTech.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Project 1 */}
            <div className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif font-bold text-ink">Radio Atlas</h3>
                  <Github size={18} className="text-moss" />
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Smart directory of online radio stations and SDR receivers, updated automatically.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-line-soft flex flex-wrap items-center gap-3">
                <a 
                  href="/tools/radio" 
                  className="text-xs font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>Live Site</span>
                  <ArrowRight size={12} />
                </a>
                <span className="text-line">•</span>
                <a 
                  href="https://github.com/SamoTech/Radio" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>GitHub</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>

            {/* Project 2 */}
            <div className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-ink font-mono text-sm">samotech-iptv-player</h3>
                  <Github size={18} className="text-moss" />
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  A modern IPTV player — M3U playlists, EPG, and streaming protocols.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-line-soft">
                <a 
                  href="https://github.com/SamoTech/samotech-iptv-player" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>GitHub Repository</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>

            {/* Project 3 */}
            <div className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-ink font-mono text-sm">skills-tree</h3>
                  <Github size={18} className="text-moss" />
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Universal, platform-agnostic skills and capability registry for AI agents.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-line-soft">
                <a 
                  href="https://github.com/SamoTech/skills-tree" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>GitHub Repository</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>

            {/* Project 4 */}
            <div className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-ink font-mono text-sm">DRIXL</h3>
                  <Github size={18} className="text-moss" />
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Compressed inter-agent communication protocol for multi-agent AI systems.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-line-soft">
                <a 
                  href="https://github.com/SamoTech/DRIXL" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>GitHub Repository</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>

            {/* Project 5 */}
            <div className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-ink font-mono text-sm">memoryos</h3>
                  <Github size={18} className="text-moss" />
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Local-first AI memory layer — persistent, searchable memory for any AI assistant.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-line-soft">
                <a 
                  href="https://github.com/SamoTech/memoryos" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>GitHub Repository</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>

            {/* Project 6 */}
            <div className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif font-bold text-ink">Farik</h3>
                  <Github size={18} className="text-moss" />
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Free open-source HR for growing teams.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-line-soft">
                <a 
                  href="https://github.com/SamoTech/Farik" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>GitHub Repository</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>

            {/* Project 7 */}
            <div className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-ink font-mono text-sm">E2ScreenRecorder</h3>
                  <Github size={18} className="text-moss" />
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Full-featured Enigma2 Screen Recorder plugin — screenshots & video from the framebuffer.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-line-soft">
                <a 
                  href="https://github.com/SamoTech/E2ScreenRecorder" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>GitHub Repository</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>

            {/* Project 8 */}
            <div className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-ink font-mono text-sm">devlens</h3>
                  <Github size={18} className="text-moss" />
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  GitHub Action that scores repository health across 9 transparent dimensions.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-line-soft">
                <a 
                  href="https://github.com/SamoTech/devlens" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>GitHub Repository</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>

            {/* Project 9 */}
            <div className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-ink font-mono text-sm">notevo</h3>
                  <Github size={18} className="text-moss" />
                </div>
                <p className="text-moss text-sm leading-relaxed">
                  Private encrypted notes with Markdown support.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-line-soft">
                <a 
                  href="https://github.com/SamoTech/notevo" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-leaf hover:text-pine inline-flex items-center gap-1"
                >
                  <span>GitHub Repository</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>
          </div>

          <div className="bg-parchment border border-line rounded-2xl p-6 text-center">
            <p className="text-ink font-medium">
              More on GitHub:{' '}
              <a 
                href="https://github.com/SamoTech" 
                target="_blank" 
                rel="noopener noreferrer"
                className="underline font-semibold text-leaf hover:text-pine inline-flex items-center gap-1 ml-1 break-words"
              >
                <span>https://github.com/SamoTech</span>
                <ExternalLink size={14} />
              </a>
            </p>
          </div>
        </section>

        {/* FAQ SECTION */}
        <section id="faq" className="scroll-mt-24 bg-white rounded-3xl p-8 sm:p-12 border border-line/80 shadow-xs space-y-6">
          <h2 className="text-3xl font-serif font-bold text-ink tracking-tight">Frequently asked questions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h3 className="text-lg font-serif font-bold text-ink">Who is Ossama Hashim?</h3>
              <p className="text-moss mt-1 leading-relaxed">Ossama Hashim is an author and Android developer from Cairo, Egypt. He writes psychological thrillers, children's coloring books, and large-print puzzle books, and builds calm Android apps under the SamoTech studio.</p>
            </div>
            <div>
              <h3 className="text-lg font-serif font-bold text-ink">What books has Ossama Hashim published?</h3>
              <p className="text-moss mt-1 leading-relaxed">His published books include the psychological thriller The Names Beneath the Static, the folk horror novella Mark Her Absent, children's books such as My First Ancient Egypt ABC & Numbers Adventure and the dinosaur coloring books, and the Extra Large Print Number Search Puzzle Book for Seniors volumes.</p>
            </div>
            <div>
              <h3 className="text-lg font-serif font-bold text-ink">Are there free samples?</h3>
              <p className="text-moss mt-1 leading-relaxed">Yes. You can download 2 large-print puzzles and 12 coloring pages from 3 books, and listen to Chapter 1 of The Names Beneath the Static. No account is needed on this site; the files open in Google Drive.</p>
            </div>
            <div>
              <h3 className="text-lg font-serif font-bold text-ink">What is Mandala Art?</h3>
              <p className="text-moss mt-1 leading-relaxed">Mandala Art: Color Book is a relaxing mandala coloring app for Android. It is free to start, with ads and optional purchases, and no account is needed.</p>
            </div>
            <div>
              <h3 className="text-lg font-serif font-bold text-ink">Where can I buy the books?</h3>
              <p className="text-moss mt-1 leading-relaxed">The books are sold on Amazon in Kindle and paperback editions, depending on the title. Each book on this page links to its Amazon edition, and the links page collects the books, free samples and the app in one place.</p>
            </div>
            <div>
              <h3 className="text-lg font-serif font-bold text-ink">How can I contact Ossama Hashim?</h3>
              <p className="text-moss mt-1 leading-relaxed">For SamoTech app support and inquiries, email ossam.hashim@gmail.com.</p>
            </div>
          </div>
          <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
            <a href="#books" className="text-leaf hover:text-pine">Published books</a>
            <a href="#free-samples" className="text-leaf hover:text-pine">Free samples</a>
            <a href="/apps/mandala-art" className="text-leaf hover:text-pine">Mandala Art</a>
            <a href="#web-tools" className="text-leaf hover:text-pine">Web tools</a>
            <a href="/samotech" className="text-leaf hover:text-pine">SamoTech Hub</a>
            <a href="/links/" className="text-leaf hover:text-pine">All links</a>
          </p>
        </section>

        {/* 6. CONTACT SECTION */}
        <section id="contact" className="scroll-mt-24 bg-white rounded-3xl p-8 sm:p-12 border border-line/80 shadow-xs space-y-8">
          <div>
            <div className="inline-flex items-center gap-2 text-leaf font-semibold text-sm uppercase tracking-wider">
              <Mail size={16} />
              <span>Get in Touch</span>
            </div>
            <h2 className="text-3xl font-serif font-bold text-ink tracking-tight mt-1">
              Contact & Social Channels
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-6">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-moss">Author Email</p>
                <a
                  href="mailto:samo.hossam@gmail.com"
                  className="block text-lg font-mono font-medium text-ink hover:text-leaf select-all"
                >
                  samo.hossam@gmail.com
                </a>
                <p className="text-xs text-moss">Tap the address to write an email.</p>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-moss">Studio Support</p>
                <a
                  href="mailto:ossam.hashim@gmail.com"
                  className="block text-lg font-mono font-medium text-ink hover:text-leaf select-all"
                >
                  ossam.hashim@gmail.com
                </a>
                <p className="text-xs text-moss">For SamoTech app support and inquiries.</p>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-moss">All Links Hub</p>
                <a 
                  href="https://ossama-hashim.cv/links/" 
                  className="text-base font-medium text-leaf hover:underline inline-flex items-center gap-1.5 break-words"
                >
                  <span>https://ossama-hashim.cv/links/</span>
                  <ArrowRight size={14} />
                </a>
              </div>
            </div>

            <div className="space-y-4 bg-cream p-6 rounded-2xl border border-line-soft flex flex-col justify-center">
              <h3 className="font-bold text-ink mb-2">Connect Online</h3>
              <ul className="space-y-3">
                <li>
                  <a 
                    href="https://www.linkedin.com/in/ossamahashim/" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-white transition-colors text-ink hover:text-leaf font-medium text-sm"
                  >
                    <Linkedin size={18} className="text-leaf" />
                    <span>LinkedIn</span>
                    <ExternalLink size={12} className="ml-auto text-moss" />
                  </a>
                </li>
                <li>
                  <a 
                    href="https://x.com/OssamaHashim" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-white transition-colors text-ink hover:text-leaf font-medium text-sm"
                  >
                    <Globe size={18} className="text-leaf" />
                    <span>X (Twitter)</span>
                    <ExternalLink size={12} className="ml-auto text-moss" />
                  </a>
                </li>
                <li>
                  <a 
                    href="https://www.youtube.com/@OssamaHashimAudio" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-white transition-colors text-ink hover:text-leaf font-medium text-sm"
                  >
                    <Youtube size={18} className="text-pine" />
                    <span>YouTube</span>
                    <ExternalLink size={12} className="ml-auto text-moss" />
                  </a>
                </li>
                <li>
                  <a 
                    href="https://www.goodreads.com/author/show/73207591.Ossama_Hashim" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-white transition-colors text-ink hover:text-leaf font-medium text-sm"
                  >
                    <BookOpen size={18} className="text-pine" />
                    <span>Goodreads Author Page</span>
                    <ExternalLink size={12} className="ml-auto text-moss" />
                  </a>
                </li>
                <li>
                  <a 
                    href="https://www.instagram.com/ossama.hashim" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-white transition-colors text-ink hover:text-leaf font-medium text-sm"
                  >
                    <Instagram size={18} className="text-pine" />
                    <span>Instagram</span>
                    <ExternalLink size={12} className="ml-auto text-moss" />
                  </a>
                </li>
                <li>
                  <a 
                    href="https://www.threads.com/@ossam.hashim" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-white transition-colors text-ink hover:text-leaf font-medium text-sm"
                  >
                    <Globe size={18} className="text-leaf" />
                    <span>Threads</span>
                    <ExternalLink size={12} className="ml-auto text-moss" />
                  </a>
                </li>
                <li>
                  <a 
                    href="https://www.pinterest.com/ossamahashimbooks" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-white transition-colors text-ink hover:text-leaf font-medium text-sm"
                  >
                    <Globe size={18} className="text-leaf" />
                    <span>Pinterest</span>
                    <ExternalLink size={12} className="ml-auto text-moss" />
                  </a>
                </li>
                <li>
                  <a 
                    href="https://www.tiktok.com/@ossamahashimbooks" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-white transition-colors text-ink hover:text-leaf font-medium text-sm"
                  >
                    <Globe size={18} className="text-leaf" />
                    <span>TikTok</span>
                    <ExternalLink size={12} className="ml-auto text-moss" />
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-pine border-t border-brass/40 mt-24 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-cream/75">
          <p>© {new Date().getFullYear()} Ossama Hashim. All rights reserved.</p>
          <nav aria-label="Site" className="flex flex-wrap gap-x-4 gap-y-1">
            <a href="#books" className="hover:text-cream">Books</a>
            <a href="#apps" className="hover:text-cream">Apps</a>
            <a href="#web-tools" className="hover:text-cream">Web Tools</a>
            <a href="/apps/mandala-art" className="hover:text-cream">Mandala Art</a>
            <a href="/samotech" className="hover:text-cream">SamoTech</a>
            <a href="#faq" className="hover:text-cream">FAQ</a>
            <a href="/links/" className="hover:text-cream">All Links</a>
          </nav>
          <p className="font-mono text-xs">Author, Android Developer & Open-Source Builder</p>
        </div>
      </footer>
    </div>
  );
}
