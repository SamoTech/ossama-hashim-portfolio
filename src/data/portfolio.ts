export type BookCategory = 'ai' | 'fiction' | 'puzzles' | 'kids';

export interface BookLink {
  label: string;
  action: string;
  href: string;
  external?: boolean;
  download?: boolean;
  ariaLabel?: string;
}

export interface BookItem {
  id: string;
  title: string;
  badge: string;
  category: BookCategory;
  cover?: string;
  coverWebp?: string;
  coverAlt?: string;
  summary: string;
  links: BookLink[];
}

export interface ProofStat {
  value: string;
  label: string;
  detail: string;
  href: string;
  external?: boolean;
}

export interface DomainPillar {
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
}

export interface WebToolItem {
  name: string;
  tag: string;
  path: string;
  description: string;
  cta: string;
  repoUrl?: string;
}

export interface AndroidAppItem {
  name: string;
  version: string;
  status: string;
  description: string;
  iconSrc?: string;
  iconKind?: 'download' | 'terminal' | 'globe';
  portalHref: string;
  portalLabel: string;
  primaryHref: string;
  primaryLabel: string;
  primaryExternal?: boolean;
}

export interface PublishedPackage {
  registry: string;
  name: string;
  version: string;
  summary: string;
  href: string;
}

export interface UpstreamContribution {
  project: string;
  summary: string;
  href: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

// Public navigation roots: nine distinct web sites, with /links/ a second destination on the Portfolio.
export const CORE_HUB_PATHS = [
  '/', '/links/', '/samotech/', '/apps/mandala-art/', '/apps/keep-or-cancel/',
  '/apps/pricehub/', '/tools/radio/', '/tools/policyforge/', '/tools/repo-registry/', '/tools/kdp-cover-fixer/',
] as const;
export const CORE_HUB_DESTINATION_COUNT = CORE_HUB_PATHS.length;

export const PROOF_STATS: ProofStat[] = [
  {
    value: '#5',
    label: 'Egypt · Committers.top',
    detail: '4,740 public commits · 31 Dec 2026',
    href: 'https://committers.top/egypt.html',
    external: true,
  },
  {
    value: '50+',
    label: 'Open-Source Repos',
    detail: 'Python, TypeScript, Kotlin',
    href: '#github',
  },
  {
    value: '10',
    label: 'Published Books',
    detail: 'AI, thrillers, puzzles & kids',
    href: '#books',
  },
  {
    value: String(CORE_HUB_DESTINATION_COUNT),
    label: 'Core Hub Destinations',
    detail: 'Nine websites, including two Portfolio entry points',
    href: '#web-tools',
  },
];

export const DOMAIN_PILLARS: DomainPillar[] = [
  {
    title: 'IT Operations & Security Engineering',
    subtitle: 'Windows · MikroTik · Networks · Compliance',
    description:
      'Managing enterprise infrastructure in Cairo and building practical auditing, firewall, and DNS governance tools used by systems administrators.',
    highlights: ['PolicyForge (232 Windows baselines)', 'PolicyForge-Audit on PowerShell Gallery', 'MikroTik Firewall Doctor & NextDNS Bot'],
  },
  {
    title: 'AI Engineering & Developer Tooling',
    subtitle: 'Agents · Protocols · Automation · CI/CD',
    description:
      'Designing portable skill registries, compressed multi-agent protocols, persistent local memory layers, and GitHub Actions that cut operational overhead.',
    highlights: ['DRIXL on PyPI (compact message format)', 'Skills Tree & Tasleem AI handoffs', 'DevLens GitHub Marketplace Action'],
  },
  {
    title: 'SamoTech Android Studio',
    subtitle: 'Offline-First · Privacy-Respecting · Kotlin',
    description:
      'Building calm, fast native Android apps focused on zero-friction utility, creative flow, and strict privacy — without unnecessary accounts or clutter.',
    highlights: ['Mandala Art: Color Book (Production v446)', 'Keep or Cancel (No ads, offline-only)', 'PriceHub Egypt (Egyptian price comparison)'],
  },
  {
    title: 'Author & Independent Publishing',
    subtitle: 'Amazon KDP · Fiction · Puzzles · AI Playbooks',
    description:
      'Writing atmospheric psychological thrillers, folk horror, senior-friendly large-print puzzle volumes, children’s books, and no-code AI playbooks.',
    highlights: ['Claude Skills for Small Business (60 free SKILL.md packages)', 'The Names Beneath the Static & Mark Her Absent', 'KDP Cover Fixer & Free Publishing Academy'],
  },
];

export const WEB_TOOLS: WebToolItem[] = [
  {
    name: 'PolicyForge',
    tag: '232 Windows Baselines',
    path: '/tools/policyforge/',
    description:
      'Windows security policy intelligence platform mapping Group Policy, ADMX, Registry keys, PowerShell scripts, Intune OMA-URIs, compliance frameworks, and MITRE ATT&CK techniques.',
    cta: 'Open PolicyForge',
    repoUrl: 'https://github.com/SamoTech/PolicyForge',
  },
  {
    name: 'Radio Atlas',
    tag: '75,000+ Stations & SDR',
    path: '/tools/radio/',
    description:
      'Live Arabic and global radio directory, Quran broadcasts, FM streams, and online SDR receivers browsable by country, genre, and language — offline-capable.',
    cta: 'Open Radio Atlas',
    repoUrl: 'https://github.com/SamoTech/Radio',
  },
  {
    name: 'RepoSource Registry',
    tag: '1,000+ Indexed Repos',
    path: '/tools/repo-registry/',
    description:
      'Open, machine-readable GitHub repository discovery dataset with documented provenance, daily editions, momentum rankings, and a structured JSON/MCP interface.',
    cta: 'Open RepoSource',
    repoUrl: 'https://github.com/SamoTech/RepoSource-Registry',
  },
  {
    name: 'KDP Cover Fixer & Academy',
    tag: '108 Guides · EN & AR',
    path: '/tools/kdp-cover-fixer/',
    description:
      'Free bilingual Amazon KDP publishing academy and cover verification tool for exact trim sizes, spine width, bleed margins, and print-ready paperback rejection fixes.',
    cta: 'Open KDP Academy',
  },
];

export const ANDROID_APPS: AndroidAppItem[] = [
  {
    name: 'Mandala Art: Color Book',
    version: 'v446.0',
    status: 'Production',
    iconSrc: '/apps/mandala-icon.png',
    description:
      'Offline-first mindful Android coloring studio: weekly designs, Studio symmetry builder, timelapse video export for Reels/Shorts, and five Zen Mode soundscapes.',
    portalHref: '/apps/mandala-art/',
    portalLabel: 'App Portal & Privacy',
    primaryHref: 'https://play.google.com/store/apps/details?id=com.samotech.mandalaart',
    primaryLabel: 'Get on Google Play',
    primaryExternal: true,
  },
  {
    name: 'Keep or Cancel: Trials & Bills',
    version: 'Closed Testing',
    status: 'Offline · No Ads',
    iconSrc: '/apps/keep-or-cancel-icon.svg',
    description:
      'Catch free trials, renewals, bills, returns, and expiring gift cards 7, 3, and 1 days ahead. Zero internet permission, no bank login, no ads — buy once, keep forever.',
    portalHref: '/apps/keep-or-cancel/',
    portalLabel: 'Explore App',
    primaryHref: '/apps/keep-or-cancel/testers',
    primaryLabel: 'Join Closed Test',
  },
  {
    name: 'VitalDiary: Wellness Journal',
    version: 'Closed Beta',
    status: 'Wellness Journal',
    iconKind: 'globe',
    description: 'Explore the wellness journal, its privacy information and current closed beta participation details.',
    portalHref: '/samotech/apps/vitaldiary/',
    portalLabel: 'App Details & Privacy',
    primaryHref: '/samotech/apps/vitaldiary/',
    primaryLabel: 'View Closed Beta Details',
  },
  {
    name: 'PriceHub Egypt',
    version: 'Egypt · EGP',
    status: 'Price Comparison',
    iconKind: 'globe',
    description:
      'Compare cash prices in EGP for phones, laptops, consoles, appliances and fashion. Check the store, warranty and time of the last price check before buying.',
    portalHref: '/apps/pricehub/',
    portalLabel: 'Price Comparisons',
    primaryHref: '/apps/pricehub/',
    primaryLabel: 'Open PriceHub',
  },
  {
    name: 'Luca Download Manager',
    version: 'v25.0',
    status: 'Internal Test',
    iconKind: 'download',
    description:
      'Multi-protocol Android download accelerator: 32-segment dynamic HTTP engine, BitTorrent & magnet support, YouTube/HLS muxing, and a crash-resilient native browser.',
    portalHref: '/samotech/apps/luca-download-manager/',
    portalLabel: 'App Details & Legal',
    primaryHref: '/samotech/apps/luca-download-manager/#support',
    primaryLabel: 'Internal Test & Support',
  },
  {
    name: 'SamoTech Multi Model Chat',
    version: 'v2.5',
    status: 'Internal Test',
    iconKind: 'terminal',
    description:
      'Multi-provider AI agent studio for Android featuring @model switching with shared memory, a 3-agent council pipeline, side-by-side Arena compare, and JSON backups.',
    portalHref: '/samotech/apps/samotech-multi-model-chat/',
    portalLabel: 'App Details & Legal',
    primaryHref: '/samotech/apps/samotech-multi-model-chat/#support',
    primaryLabel: 'Internal Test & Support',
  },
  {
    name: 'Egypt Travel Guide',
    version: 'v3.0',
    status: 'Internal Test',
    iconKind: 'globe',
    description:
      'Offline-first Android companion covering 10 Egyptian regions, 45 verified attractions across all 7 UNESCO World Heritage Sites, custom explorer map, and 12-language AI guide.',
    portalHref: '/samotech/apps/egypt-travel-guide/',
    portalLabel: 'App Details & Legal',
    primaryHref: '/samotech/apps/egypt-travel-guide/#support',
    primaryLabel: 'Internal Test & Support',
  },
];

export const BOOKS: BookItem[] = [
  {
    id: 'claude-skills-for-small-business',
    title: 'Claude Skills for Small Business',
    badge: 'AI & Automation · 60 Ready-to-Install SKILL.md Packages',
    category: 'ai',
    cover: '/covers/Claude-Skills-for-Small-Business-thumb.jpg',
    coverWebp: '/covers/Claude-Skills-for-Small-Business-thumb.webp',
    coverAlt: 'Cover of Claude Skills for Small Business by Ossama Hashim',
    summary:
      '60 ready-to-install SKILL.md packages with 60 worked examples, 60 safe test fixtures, failure repairs, 90-second QA checklists, an automated validator, and Claude Free support (availability and usage limits vary) — zero code required.',
    links: [
      {
        label: 'Book guide, comparison & 60-Skill catalog',
        action: 'Explore 60 Skills',
        href: '/books/claude-skills-for-small-business/',
        ariaLabel: 'Explore Claude Skills for Small Business book page and 60-Skill catalog',
      },
      {
        label: 'Kindle edition (Check current price on Amazon)',
        action: 'Buy on Amazon',
        href: 'https://www.amazon.com/dp/B0HY6LR1L5',
        external: true,
        ariaLabel: 'Buy Claude Skills for Small Business Kindle edition on Amazon',
      },
      {
        label: 'Paperback edition (ISBN 9798158516283)',
        action: 'Paperback on Amazon',
        href: 'https://www.amazon.com/dp/B0HY6RGRTZ',
        external: true,
        ariaLabel: 'Buy Claude Skills for Small Business Paperback edition on Amazon',
      },
      {
        label: 'All 60 Companion Skills (.zip)',
        action: 'Download Free ZIP',
        href: '/downloads/ALL-60-CLAUDE-SKILLS.zip',
        download: true,
      },
      {
        label: 'Open-source SKILL.md repository',
        action: 'Browse on GitHub',
        href: 'https://github.com/SamoTech/claude-skills-playbook',
        external: true,
      },
    ],
  },
  {
    id: 'names-beneath-static',
    title: 'The Names Beneath the Static',
    badge: 'Psychological Thriller',
    category: 'fiction',
    cover: '/covers/The-Names-Beneath-the-Static.jpg',
    coverAlt: 'Cover of The Names Beneath the Static',
    summary:
      'A dead radio frequency crackles back to life carrying a name no one was supposed to hear again. Listen to Chapter 1 free before reading.',
    links: [
      {
        label: 'Book page & free Chapter 1 audio',
        action: 'Open Book Page',
        href: '/books/the-names-beneath-the-static/',
        ariaLabel: 'Open The Names Beneath the Static book page with free Chapter 1 audio and both editions',
      },
      {
        label: 'Kindle edition',
        action: 'Read on Kindle',
        href: 'https://www.amazon.com/dp/B0HQWJB8SQ',
        external: true,
        ariaLabel: 'View Kindle edition of The Names Beneath the Static on Amazon',
      },
      {
        label: 'Paperback edition',
        action: 'Buy Paperback',
        href: 'https://www.amazon.com/dp/B0HQWH7TTK',
        external: true,
        ariaLabel: 'View paperback edition of The Names Beneath the Static on Amazon',
      },
      {
        label: 'Chapter 1 — Free audio (AI narration)',
        action: 'Listen on YouTube',
        href: 'https://www.youtube.com/watch?v=X3bWQNa-sTo',
        external: true,
      },
    ],
  },
  {
    id: 'mark-her-absent',
    title: 'Mark Her Absent: A Folk Horror Novella',
    badge: 'Folk Horror Novella',
    category: 'fiction',
    cover: '/covers/Mark-Her-Absent.jpg',
    coverAlt: 'Cover of Mark Her Absent: A Folk Horror Novella',
    summary:
      'Five names on the door. One line left blank. A folk horror story built around quiet dread, ritual, and the truth a community refuses to name.',
    links: [
      {
        label: 'Book overview & details',
        action: 'Open Book Page',
        href: '/books/mark-her-absent/',
        ariaLabel: 'Open Mark Her Absent: A Folk Horror Novella book page',
      },
      {
        label: 'Kindle edition',
        action: 'Read on Kindle',
        href: 'https://www.amazon.com/dp/B0HWJYN833',
        external: true,
        ariaLabel: 'View Kindle edition of Mark Her Absent on Amazon',
      },
    ],
  },
  {
    id: 'number-search-1',
    title: 'Extra Large Print Number Search Puzzle Book for Seniors (Vol. 1)',
    badge: 'Large-Print Puzzles · 100 Games',
    category: 'puzzles',
    cover: '/covers/Number-Search-Puzzle-Book.jpg',
    coverAlt: 'Cover of Extra Large Print Number Search Puzzle Book for Seniors Vol. 1',
    summary:
      '100 easy-to-read number find brain games designed for comfortable reading. Try two printable puzzles free before choosing a volume.',
    links: [
      {
        label: 'Volume 1 details & free sample',
        action: 'Open Book Page',
        href: '/books/number-search-volume-1/',
        ariaLabel: 'Open Extra Large Print Number Search Volume 1 book page',
      },
      {
        label: 'Compare all 3 Number Search volumes',
        action: 'Compare Volumes 1–3',
        href: '/books/number-search-series/',
        ariaLabel: 'Compare all 3 volumes of Extra Large Print Number Search for Seniors',
      },
      {
        label: 'Paperback edition',
        action: 'Buy Paperback',
        href: 'https://www.amazon.com/dp/B0HTYRV9SR',
        external: true,
        ariaLabel: 'View paperback edition of Extra Large Print Number Search Vol. 1 on Amazon',
      },
      {
        label: 'Shared Volume 1 preview — 2 printable puzzles',
        action: 'Download PDF',
        href: 'https://drive.google.com/file/d/13u4BYn5EnnwkEg5sF5SrxCPDUbpNPyol/view?usp=drivesdk',
        external: true,
      },
      {
        label: 'Inside-the-book walkthrough',
        action: 'Watch on YouTube',
        href: 'https://youtu.be/HdMiH4YVDV4',
        external: true,
      },
    ],
  },
  {
    id: 'number-search-2',
    title: 'Extra Large Print Number Search for Seniors: Volume 2',
    badge: 'Large-Print Puzzles · 100 New Games',
    category: 'puzzles',
    cover: '/covers/Number-Search-Volume-2.jpg',
    coverAlt: 'Cover of Extra Large Print Number Search Puzzle Book for Seniors Volume 2',
    summary:
      '100 all-new extra-large print number search brain games with full solutions and clean high-contrast typography.',
    links: [
      {
        label: 'Volume 2 details & comparison',
        action: 'Open Book Page',
        href: '/books/number-search-volume-2/',
        ariaLabel: 'Open Extra Large Print Number Search Volume 2 book page',
      },
      {
        label: 'Paperback edition',
        action: 'Buy Paperback',
        href: 'https://www.amazon.com/dp/B0HV8HMSSB',
        external: true,
        ariaLabel: 'Buy paperback edition of Extra Large Print Number Search Vol. 2 on Amazon',
      },
      {
        label: 'Shared Volume 1 preview — 2 printable puzzles',
        action: 'Download PDF',
        href: 'https://drive.google.com/file/d/13u4BYn5EnnwkEg5sF5SrxCPDUbpNPyol/view?usp=drivesdk',
        external: true,
        ariaLabel: 'Download the shared two-puzzle printable PDF preview from Number Search Volume 1',
      },
    ],
  },
  {
    id: 'number-search-3',
    title: 'Extra Large Print Number Search for Seniors: Volume 3',
    badge: 'Large-Print Puzzles · 4 Difficulty Levels',
    category: 'puzzles',
    cover: '/covers/Number-Search-Volume-3.jpg',
    coverAlt: 'Cover of Extra Large Print Number Search Puzzle Book for Seniors Volume 3',
    summary:
      '100 brand-new grids — zero repeats from Volumes 1 or 2 — spanning four difficulty levels from warm-ups to eight-direction hunts, with no arithmetic required.',
    links: [
      {
        label: 'Volume 3 details & 4 difficulty levels',
        action: 'Open Book Page',
        href: '/books/number-search-volume-3/',
        ariaLabel: 'Open Extra Large Print Number Search Volume 3 book page',
      },
      {
        label: 'Paperback edition',
        action: 'Buy Paperback',
        href: 'https://www.amazon.com/dp/B0HW2JN5QJ',
        external: true,
        ariaLabel: 'Buy paperback edition of Extra Large Print Number Search Vol. 3 on Amazon',
      },
      {
        label: 'Compare all 3 Number Search volumes',
        action: 'Compare Volumes 1–3',
        href: '/books/number-search-series/',
        ariaLabel: 'Compare Volumes 1, 2, and 3 of Extra Large Print Number Search for Seniors',
      },
    ],
  },
  {
    id: 'nostalgic-seasons',
    title: 'Nostalgic Seasons Word Search',
    badge: 'Large-Print Word Search',
    category: 'puzzles',
    cover: '/covers/Nostalgic-Seasons-Word-Search.jpg',
    coverAlt: 'Cover of Nostalgic Seasons Large Print Word Search for Seniors',
    summary:
      'A cozy, seasonal large-print word search volume crafted for relaxed afternoons and screen-free mental exercise.',
    links: [
      {
        label: 'Book overview & seasonal themes',
        action: 'Open Book Page',
        href: '/books/nostalgic-seasons-word-search/',
        ariaLabel: 'Open Nostalgic Seasons Word Search book page',
      },
      {
        label: 'Paperback edition',
        action: 'Buy Paperback',
        href: 'https://www.amazon.com/dp/B0HW8SH6QH',
        external: true,
        ariaLabel: 'View paperback edition of Nostalgic Seasons Word Search on Amazon',
      },
    ],
  },
  {
    id: 'egypt-abc',
    title: 'My First Ancient Egypt ABC & Numbers Adventure',
    badge: 'Children’s Book · Ages 3–6',
    category: 'kids',
    cover: '/covers/Egypt-ABC.jpg',
    coverAlt: 'Cover of My First Ancient Egypt ABC & Numbers Adventure',
    summary:
      'An illustrated introduction to letters and numbers through pyramids, pharaohs, and playful Ancient Egyptian scenes for early learners.',
    links: [
      {
        label: 'Book page & shared coloring pack',
        action: 'Open Book Page',
        href: '/books/my-first-ancient-egypt-abc/',
        ariaLabel: 'Open My First Ancient Egypt ABC book page',
      },
      {
        label: 'Paperback edition',
        action: 'Buy Paperback',
        href: 'https://www.amazon.com/dp/B0HQD85FLN',
        external: true,
        ariaLabel: 'Buy paperback edition of My First Ancient Egypt ABC on Amazon',
      },
      {
        label: 'Shared coloring pack — 12 kids’ pages',
        action: 'Download PDF',
        href: 'https://drive.google.com/file/d/1d-QVzT2xoBsgjVqVCQlUW9LbgLuZVNVr/view?usp=drivesdk',
        external: true,
        ariaLabel: 'Download the shared 12-page kids coloring pack',
      },
    ],
  },
  {
    id: 'little-dino',
    title: 'Little Dino Playtime: Big & Easy Dinosaur Coloring Book',
    badge: 'Kids Coloring · Ages 4–8',
    category: 'kids',
    cover: '/covers/Little-Dino-Playtime.jpg',
    coverAlt: 'Cover of Little Dino Playtime',
    summary:
      'Bold, friendly dinosaur scenes with clean outlines built for young hands learning to color with confidence.',
    links: [
      {
        label: 'Book page & shared coloring pack',
        action: 'Open Book Page',
        href: '/books/little-dino-playtime/',
        ariaLabel: 'Open Little Dino Playtime book page',
      },
      {
        label: 'Paperback edition',
        action: 'Buy Paperback',
        href: 'https://www.amazon.com/dp/B0HP83RCTV',
        external: true,
        ariaLabel: 'Buy paperback edition of Little Dino Playtime on Amazon',
      },
      {
        label: 'Shared coloring pack — 12 kids’ pages',
        action: 'Download PDF',
        href: 'https://drive.google.com/file/d/1d-QVzT2xoBsgjVqVCQlUW9LbgLuZVNVr/view?usp=drivesdk',
        external: true,
        ariaLabel: 'Download the shared 12-page kids coloring pack',
      },
    ],
  },
  {
    id: 'dino-coloring',
    title: 'Dinosaur Coloring Book for Kids Ages 4–8',
    badge: 'Kids Coloring · Ages 4–8',
    category: 'kids',
    cover: '/covers/Dinosaur-Coloring-Book.jpg',
    coverAlt: 'Cover of Dinosaur Coloring Book for Kids Ages 4-8',
    summary:
      'An imaginative collection of prehistoric adventures designed for screen-free creativity and giftable family fun.',
    links: [
      {
        label: 'Book page & shared coloring pack',
        action: 'Open Book Page',
        href: '/books/dinosaur-coloring-book-ages-4-8/',
        ariaLabel: 'Open Dinosaur Coloring Book for Kids Ages 4-8 book page',
      },
      {
        label: 'Paperback edition',
        action: 'Buy Paperback',
        href: 'https://www.amazon.com/dp/B0HP7NBD9V',
        external: true,
        ariaLabel: 'Buy paperback edition of Dinosaur Coloring Book for Kids Ages 4-8 on Amazon',
      },
      {
        label: 'Shared coloring pack — 12 kids’ pages',
        action: 'Download PDF',
        href: 'https://drive.google.com/file/d/1d-QVzT2xoBsgjVqVCQlUW9LbgLuZVNVr/view?usp=drivesdk',
        external: true,
        ariaLabel: 'Download the shared 12-page kids coloring pack',
      },
    ],
  },
];

export const PUBLISHED_PACKAGES: PublishedPackage[] = [
  {
    registry: 'PowerShell Gallery',
    name: 'PolicyForge-Audit',
    version: 'v1.3.0',
    summary: 'Strictly read-only Windows security baseline auditor covering 123 PolicyForge policies (237 registry checks + 12 secedit Account Policy checks).',
    href: 'https://www.powershellgallery.com/packages/PolicyForge-Audit/1.3.0',
  },
  {
    registry: 'PyPI',
    name: 'drixl',
    version: 'MIT · Python',
    summary: 'Compressed inter-agent communication protocol for multi-agent AI systems — offers compact and XML formats.',
    href: 'https://pypi.org/project/drixl/',
  },
  {
    registry: 'GitHub Marketplace',
    name: 'DevLens Repo Health',
    version: 'GitHub Action',
    summary: 'Automated GitHub Action that scores repository health across 9 transparent engineering dimensions and optionally updates READMEs.',
    href: 'https://github.com/marketplace/actions/devlens-repo-health',
  },
];

export const UPSTREAM_CONTRIBUTIONS: UpstreamContribution[] = [
  {
    project: 'OrbitOS (codehubbers/OrbitOS)',
    summary: 'Merged keyboard-accessible snap layout picker (#247), window search & restore (#252), and Notification Center with Do Not Disturb (#221).',
    href: 'https://github.com/codehubbers/OrbitOS/pull/247',
  },
  {
    project: 'Cloudstream (recloudstream/cloudstream)',
    summary: 'Merged Android audio compressor fix after player creation (#3241) and storage access fix for incompatible providers (#3252).',
    href: 'https://github.com/recloudstream/cloudstream/pull/3241',
  },
];

export const OPEN_SOURCE_HIGHLIGHTS = [
  {
    name: 'mikrotik-blocker',
    desc: 'Production web app & Firewall Doctor to inspect RouterOS configs and block domains via MikroTik IP address lists.',
    liveHref: 'https://mikrotik-blocker.vercel.app/doctor',
    repoHref: 'https://github.com/SamoTech/mikrotik-blocker',
  },
  {
    name: 'skills-tree',
    desc: 'Universal, platform-agnostic skills and capability registry for AI agents with dependency and runtime evidence mapping.',
    liveHref: 'https://samotech.github.io/skills-tree/',
    repoHref: 'https://github.com/SamoTech/skills-tree',
  },
  {
    name: 'NextDNS-Telegram-Bot',
    desc: 'Self-hosted Telegram control panel for NextDNS profiles — manage DNS rules, inspect queries, and get alerts on Cloudflare Workers.',
    repoHref: 'https://github.com/SamoTech/NextDNS-Telegram-Bot',
  },
  {
    name: 'tasleem',
    desc: 'Long-term memory and confirmed project handoffs between AI coding assistants using plain Markdown files you own.',
    repoHref: 'https://github.com/SamoTech/tasleem',
  },
  {
    name: 'samotech-iptv-player',
    desc: 'Provider-agnostic PySide6/libVLC desktop IPTV player for authorized M3U playlists and EPG with isolated provider adapters.',
    repoHref: 'https://github.com/SamoTech/samotech-iptv-player',
  },
  {
    name: 'memoryos',
    desc: 'Local-first AI memory layer — persistent, searchable context designed for any AI assistant without vendor lock-in.',
    repoHref: 'https://github.com/SamoTech/memoryos',
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    q: 'Who is Ossama Hashim?',
    a: 'Ossama Hashim is an IT Manager, security & AI systems engineer, Android studio founder (SamoTech), and published author based in Cairo, Egypt. He builds enterprise security tools, offline-first Android apps, open-source developer tooling (ranked #5 for Egypt on Committers.top on 31 Dec 2026), and books across fiction, puzzles, kids, and AI.',
  },
  {
    q: 'What is unified under ossama-hashim.cv?',
    a: `ossama-hashim.cv brings together ${CORE_HUB_DESTINATION_COUNT} core destinations across nine websites under one domain: this executive portfolio, the book & reader links hub (/links/), the SamoTech Android studio compliance portal (/samotech/), Mandala Art (/apps/mandala-art/), Keep or Cancel (/apps/keep-or-cancel/), PriceHub Egypt (/apps/pricehub/), Radio Atlas (/tools/radio/), PolicyForge (/tools/policyforge/), RepoSource Registry (/tools/repo-registry/), and KDP Cover Fixer & Academy (/tools/kdp-cover-fixer/).`,
  },
  {
    q: 'Are there free book samples and companion downloads?',
    a: 'Yes — no account is required. You can download all 60 ready-to-install SKILL.md packages from Claude Skills for Small Business (.zip), 2 printable large-print number search puzzles, 12 coloring pages from 3 kids’ books, and stream Chapter 1 of The Names Beneath the Static on YouTube.',
  },
  {
    q: 'How can I try or test SamoTech Android apps?',
    a: 'Mandala Art: Color Book is live in Production on Google Play. Keep or Cancel: Trials & Bills is currently in Google Play Closed Testing (join via /apps/keep-or-cancel/testers), VitalDiary is in Closed Beta (details at /samotech/apps/vitaldiary/), and Luca Download Manager, Multi Model Chat, and Egypt Travel Guide have Internal Testing opt-in instructions on /samotech/.',
  },
  {
    q: 'Can I collaborate, hire, or sponsor your open-source work?',
    a: 'Yes. For IT/security consulting, app support, or publishing inquiries, email contact@ossama-hashim.cv (general & consulting), support@ossama-hashim.cv (apps & tools), or books@ossama-hashim.cv (publishing). To support ongoing maintenance of PolicyForge, Radio Atlas, and open-source tools, you can sponsor @SamoTech directly on GitHub Sponsors.',
  },
];
