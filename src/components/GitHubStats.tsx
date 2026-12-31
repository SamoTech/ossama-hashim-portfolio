import { useEffect, useRef, useState } from 'react';
import {
  Github,
  Star,
  GitFork,
  Users,
  BookMarked,
  ExternalLink,
  Award,
} from 'lucide-react';

type Repo = {
  name: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks: number;
  url: string;
};

type LanguageStat = {
  name: string;
  count: number;
};

type GitHubStatsData = {
  repos: number;
  stars: number;
  forks: number;
  followers: number;
  topRepos: Repo[];
  languages: LanguageStat[];
  fetchedAt: string | null;
  live: boolean;
};

/**
 * Verified baseline figures against the public GitHub API on Dec 29, 2026.
 * Rendered immediately during SSR prerender (zero CLS), then refreshed live in the browser.
 */
const BASELINE: GitHubStatsData = {
  repos: 50,
  stars: 75,
  forks: 18,
  followers: 285,
  topRepos: [
    {
      name: 'PolicyForge',
      description:
        'Microsoft Group Policy Intelligence Platform — GPO, ADMX, Intune CSP, Registry mappings, PowerShell translations, and deployment templates.',
      language: 'TypeScript',
      stars: 11,
      forks: 1,
      url: 'https://github.com/SamoTech/PolicyForge',
    },
    {
      name: 'mikrotik-blocker',
      description:
        'Production web app & Firewall Doctor to block websites on MikroTik routers using IP address lists.',
      language: 'JavaScript',
      stars: 9,
      forks: 0,
      url: 'https://github.com/SamoTech/mikrotik-blocker',
    },
    {
      name: 'skills-tree',
      description:
        'Universal, platform-agnostic skills and capability registry for AI agents with dependency mapping.',
      language: 'Python',
      stars: 5,
      forks: 4,
      url: 'https://github.com/SamoTech/skills-tree',
    },
    {
      name: 'stalker-to-m3u',
      description:
        'Convert Stalker/Ministra IPTV portal (MAC-based) to M3U playlist with channel filtering.',
      language: 'Python',
      stars: 5,
      forks: 6,
      url: 'https://github.com/SamoTech/stalker-to-m3u',
    },
    {
      name: 'DRIXL',
      description:
        'Compressed inter-agent communication protocol for multi-agent AI systems — supports compact and XML messages.',
      language: 'Python',
      stars: 3,
      forks: 1,
      url: 'https://github.com/SamoTech/DRIXL',
    },
    {
      name: 'samotech-iptv-player',
      description:
        'Provider-agnostic PySide6/libVLC desktop IPTV player for authorized M3U playlists and EPG.',
      language: 'Python',
      stars: 3,
      forks: 0,
      url: 'https://github.com/SamoTech/samotech-iptv-player',
    },
  ],
  languages: [
    { name: 'Python', count: 19 },
    { name: 'TypeScript', count: 8 },
    { name: 'JavaScript', count: 7 },
    { name: 'HTML', count: 5 },
    { name: 'Kotlin', count: 1 },
    { name: 'Dart', count: 1 },
    { name: 'Shell', count: 1 },
    { name: 'PHP', count: 1 },
  ],
  fetchedAt: null,
  live: false,
};

const LANG_COLORS: Record<string, string> = {
  Python: '#3572A5',
  TypeScript: '#3178C6',
  JavaScript: '#D4B52C',
  HTML: '#E34C26',
  Kotlin: '#7F52FF',
  Shell: '#4EAA25',
  Dart: '#00B4AB',
  PHP: '#4F5D95',
  CSS: '#663399',
  Java: '#B07219',
  'C++': '#F34B7D',
  Go: '#00ADD8',
  Rust: '#DEA584',
};

function langColor(language: string | null): string {
  if (!language) return '#94A3B8';
  return LANG_COLORS[language] ?? '#64748B';
}

export default function GitHubStats() {
  const [stats, setStats] = useState<GitHubStatsData>(BASELINE);
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    let started = false;

    async function load() {
      if (started) return;
      started = true;
      try {
        const [userRes, reposRes] = await Promise.all([
          fetch('https://api.github.com/users/SamoTech'),
          fetch('https://api.github.com/users/SamoTech/repos?per_page=100&sort=updated'),
        ]);
        if (!userRes.ok || !reposRes.ok) return;
        const user = await userRes.json();
        const repos = await reposRes.json();
        if (!Array.isArray(repos)) return;

        const sorted = [...repos].sort(
          (a, b) => (b.stargazers_count ?? 0) - (a.stargazers_count ?? 0),
        );
        const langCounts = new Map<string, number>();
        repos.forEach((r) => {
          if (r.language) {
            langCounts.set(r.language, (langCounts.get(r.language) ?? 0) + 1);
          }
        });
        const languages: LanguageStat[] = [...langCounts.entries()]
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count);

        if (!cancelled) {
          setStats({
            repos: user.public_repos ?? repos.length,
            stars: repos.reduce((s, r) => s + (r.stargazers_count ?? 0), 0),
            forks: repos.reduce((s, r) => s + (r.forks_count ?? 0), 0),
            followers: user.followers ?? 0,
            topRepos: sorted.slice(0, 6).map((r) => ({
              name: r.name,
              description: r.description,
              language: r.language,
              stars: r.stargazers_count ?? 0,
              forks: r.forks_count ?? 0,
              url: r.html_url,
            })),
            languages,
            fetchedAt: new Date().toISOString(),
            live: true,
          });
        }
      } catch {
        // Keep verified baseline without layout shift
      }
    }

    const node = sectionRef.current;
    if (typeof IntersectionObserver !== 'undefined' && node) {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            observer.disconnect();
            load();
          }
        },
        { rootMargin: '400px 0px' },
      );
      observer.observe(node);
      return () => {
        cancelled = true;
        observer.disconnect();
      };
    }

    return () => {
      cancelled = true;
    };
  }, []);

  const maxLang = Math.max(1, ...stats.languages.map((l) => l.count));

  return (
    <section ref={sectionRef} id="github" className="deferred-section scroll-mt-24 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 text-brass font-semibold text-xs uppercase tracking-[0.16em]">
            <Award size={15} />
            <span>Ranked #5 in Egypt on Committers.top · 4,740 commits · 31 Dec 2026</span>
          </p>
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-ink tracking-tight mt-1.5">
            Open Source, by the Numbers
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <a
            href="https://github.com/sponsors/SamoTech"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-parchment border border-line text-ink text-sm font-semibold transition-colors"
          >
            <span>Sponsor on GitHub</span>
            <ExternalLink size={13} />
          </a>
          <a
            href="https://github.com/SamoTech"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-pine hover:bg-pine-deep text-white text-sm font-medium shadow-sm transition-colors"
          >
            <Github size={16} />
            <span>@SamoTech</span>
            <ExternalLink size={14} />
          </a>
        </div>
      </div>

      {/* Headline stat tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs text-center">
          <div className="w-10 h-10 mx-auto rounded-xl bg-parchment text-leaf flex items-center justify-center">
            <BookMarked size={20} />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-ink tabular-nums">{stats.repos}</p>
          <p className="text-xs font-medium text-moss mt-1">Public Repositories</p>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs text-center">
          <div className="w-10 h-10 mx-auto rounded-xl bg-parchment text-brass flex items-center justify-center">
            <Star size={20} />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-ink tabular-nums">{stats.stars}</p>
          <p className="text-xs font-medium text-moss mt-1">Total Stars</p>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs text-center">
          <div className="w-10 h-10 mx-auto rounded-xl bg-parchment text-pine flex items-center justify-center">
            <GitFork size={20} />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-ink tabular-nums">{stats.forks}</p>
          <p className="text-xs font-medium text-moss mt-1">Total Forks</p>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-line/80 shadow-xs text-center">
          <div className="w-10 h-10 mx-auto rounded-xl bg-parchment text-pine flex items-center justify-center">
            <Users size={20} />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-ink tabular-nums">{stats.followers}</p>
          <p className="text-xs font-medium text-moss mt-1">GitHub Followers</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Most-starred repos */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs">
          <h3 className="font-serif text-lg font-bold text-ink">Most Starred Repositories</h3>
          <ul className="mt-4 space-y-4">
            {stats.topRepos.map((repo) => (
              <li key={repo.name} className="border-b border-line-soft last:border-0 pb-4 last:pb-0">
                <a
                  href={repo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-sm font-semibold text-leaf hover:text-pine inline-flex items-center gap-1 py-1.5"
                >
                  <span>{repo.name}</span>
                  <ExternalLink size={12} />
                </a>
                {repo.description && (
                  <p className="text-moss text-sm leading-relaxed mt-1">
                    {repo.description}
                  </p>
                )}
                <div className="flex items-center gap-4 mt-2 text-xs text-moss">
                  {repo.language && (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ backgroundColor: langColor(repo.language) }}
                      />
                      {repo.language}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Star size={12} className="text-brass-bright" />
                    {repo.stars}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <GitFork size={12} />
                    {repo.forks}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Top languages */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line/80 shadow-xs">
          <h3 className="font-serif text-lg font-bold text-ink">Primary Stack &amp; Languages</h3>
          <p className="text-moss text-sm mt-1">
            Public repositories across Python, TypeScript, JavaScript, Kotlin, and Dart
          </p>
          <ul className="mt-5 space-y-4">
            {stats.languages.slice(0, 8).map((lang) => (
              <li key={lang.name}>
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="inline-flex items-center gap-2 font-medium text-ink">
                    <span
                      className="w-2.5 h-2.5 rounded-full inline-block"
                      style={{ backgroundColor: langColor(lang.name) }}
                    />
                    {lang.name}
                  </span>
                  <span className="text-moss font-mono text-xs">
                    {lang.count} {lang.count === 1 ? 'repo' : 'repos'}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-parchment overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.round((lang.count / maxLang) * 100)}%`,
                      backgroundColor: langColor(lang.name),
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Freshness note */}
      <p className="text-center text-xs text-moss">
        {stats.live && stats.fetchedAt ? (
          <>
            Live from the GitHub API · updated{' '}
            {new Date(stats.fetchedAt).toLocaleString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </>
        ) : (
          <>Verified against the public GitHub API · Dec 29, 2026</>
        )}
      </p>
    </section>
  );
}
