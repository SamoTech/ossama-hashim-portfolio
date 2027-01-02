/**
 * ossama-hashim-router
 * Single Worker router unifying 9 sites under https://ossama-hashim.cv
 * Origins are untouched - this only proxies to them.
 */

const APEX = "ossama-hashim.cv";
const APEX_URL = "https://" + APEX;
const WWW_HOST = "www." + APEX;
const PROXY_HEADER = "X-Hub-Proxy";
const PROXY_HEADER_VALUE = "ossama-hashim-cv-hub";

const FALLBACK_ORIGIN = "https://ossama-hashim.web.app";

const MOUNTS = [
  { prefix: "/samotech", origin: "https://samotech-origin.web.app", sitemapOrigins: ["https://samotech.web.app"] },
  { prefix: "/apps/mandala-art", origin: "https://mandala-origin.web.app", sitemapOrigins: ["https://samotech-mandala-art.web.app"] },
  { prefix: "/apps/keep-or-cancel", origin: "https://keep-or-cancel.web.app" },
  { prefix: "/apps/pricehub", origin: "https://pricehub-eg.web.app" },
  { prefix: "/tools/radio", origin: "https://samotech.github.io/Radio" },
  { prefix: "/tools/policyforge", origin: "https://policyforge-72p.pages.dev", sitemapOrigins: ["https://ms-gpo.vercel.app"] },
  { prefix: "/tools/repo-registry", origin: "https://repo-source-registry.pages.dev", sitemapOrigins: ["https://repo-source-registry.vercel.app"] },
  { prefix: "/tools/kdp-cover-fixer", origin: "https://kdp-cover-fixer.pages.dev" }
];

const ADMOB_LINE = "google.com, pub-3703596518277340, DIRECT, f08c47fec0942fa0";

const ROBOTS_TXT =
  "User-agent: *\n" +
  "Allow: /\n" +
  "Disallow: /tools/repo-registry/compare\n" +
  "Disallow: /tools/repo-registry/search\n" +
  "Disallow: /compare\n" +
  "Disallow: /search\n" +
  "Disallow: /apps/pricehub/compare\n" +
  "Sitemap: " + APEX_URL + "/sitemap.xml\n";

/*
 * PriceHub publishes a nested <sitemapindex>, which Google Search Console
 * rejects. Its 4 children are listed directly here instead.
 */
const SITEMAP_PATHS = [
  "/sitemap-main.xml",
  "/samotech/sitemap.xml",
  "/apps/mandala-art/sitemap.xml",
  "/apps/keep-or-cancel/sitemap.xml",
  "/apps/pricehub/sitemap-core.xml",
  "/apps/pricehub/sitemap-hubs.xml",
  "/apps/pricehub/sitemap-products.xml",
  "/apps/pricehub/sitemap-comparisons.xml",
  "/tools/radio/sitemap.xml",
  "/tools/policyforge/sitemap.xml",
  "/tools/repo-registry/sitemap.xml",
  "/tools/kdp-cover-fixer/sitemap.xml"
];

const SITEMAP_INDEX =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  SITEMAP_PATHS.map(function (p) {
    return "  <sitemap><loc>" + APEX_URL + p + "</loc></sitemap>";
  }).join("\n") +
  "\n</sitemapindex>\n";

const EMPTY_URLSET =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n';

/* Matches /sitemap.xml and any /sitemap-<name>.xml child sitemap. */
const SITEMAP_FILE_RE = /^\/sitemap[^\/]*\.xml$/;

/* Schemes / forms that must never be rewritten. */
const SKIP_PREFIXES = ["#", "//", "data:", "mailto:", "tel:", "javascript:", "blob:"];

/* Root-level paths that belong to a mounted app, not the fallback origin. */
const ASSET_PREFIXES = [
  "/_next/",
  "/api/",
  "/data/",
  "/assets/",
  "/icons/",
  "/fonts/",
  "/js/",
  "/css/",
  "/images/",
  "/policies/",
  "/guides/"
];

const ASSET_EXTENSIONS = [".js", ".mjs", ".css", ".json", ".woff2", ".png", ".jpg", ".webp", ".svg"];

/* Unified GA4 property: "Ossama Hashim Unified Hub". */
const GA4_ID = "G-Q0JDCHJVJL";

// GA Consent Mode (advanced): tag loads immediately with analytics_storage
// denied, so visits send cookieless aggregate pings; granting consent updates
// to full cookie measurement. One shared choice key across Hub pages; sites
// with their own choice UI (Mandala, Keep) write the same key.
function hubChoice(id) {
  if (window.__ohUnifiedGa) return;
  window.__ohUnifiedGa = 1;
  const key = 'oh.hub.analytics.v1';
  const allowed = () => {
    try { return localStorage.getItem(key) === 'yes'; } catch { return false; }
  };
  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) window.gtag = function(){ window.dataLayer.push(arguments); };
  const tag = window.gtag;
  if (!window.__ohConsentDefault) {
    window.__ohConsentDefault = 1;
    tag('consent', 'default', {ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',functionality_storage:'granted',security_storage:'granted',wait_for_update:500});
    tag('set', 'ads_data_redaction', true);
    tag('set', 'url_passthrough', true);
    if (allowed()) tag('consent', 'update', { analytics_storage: 'granted' });
  }
  const keepParams = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','fbclid','msclkid'];
  const cleanParams = new URLSearchParams();
  const rawParams = new URLSearchParams(location.search);
  for (const p of keepParams) {
    const v = rawParams.get(p);
    if (v) cleanParams.set(p, v);
  }
  const cleanSearch = cleanParams.toString();
  const cleanLocation = location.origin + location.pathname + (cleanSearch ? '?' + cleanSearch : '');
  let cleanReferrer = '';
  try {
    if (document.referrer) {
      const ref = new URL(document.referrer);
      if (ref.protocol === 'http:' || ref.protocol === 'https:') cleanReferrer = ref.origin + '/';
    }
  } catch {}
  tag('js', new Date());
  tag('config', id, { cookie_prefix:'oh', cookie_domain:'none', cookie_path:'/',
    allow_google_signals:false, allow_ad_personalization_signals:false,
    page_location:cleanLocation, page_referrer:cleanReferrer, send_page_view:true });
  if (!document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) {
    const js = document.createElement('script');
    js.async = true;
    js.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(js);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (!a || a.hasAttribute('data-event') || a.hasAttribute('data-outbound-retailer')) return;
    const target = new URL(a.href, location.href);
    const host = target.hostname, path = target.pathname;
    const local = target.origin === location.origin;
    let event;
    if (['www.amazon.com','amazon.com'].includes(host)) event = 'amazon_click';
    else if (host === 'play.google.com' && path === '/store/apps/details') event = 'play_click';
    else if (host === 'play.google.com' && path.startsWith('/apps/testing/')) event = 'tester_join_click';
    else if (host === 'github.com') event = 'github_click';
    else if (local && path.startsWith('/downloads/') && /\.zip$/i.test(path)) event = 'zip_download';
    else if (local && /\.pdf$/i.test(path)) event = 'sample_download';
    else if (local && path.startsWith('/books/claude-skills-for-small-business') &&
      !location.pathname.startsWith('/books/claude-skills-for-small-business')) event = 'book_cta_click';
    if (!event) return;
    const attr = s => /^[a-z0-9._-]{1,72}$/i.test(s || '') ? s : undefined;
    const asin = path.match(/\/dp\/([A-Z0-9]{10})(?:\/|$)/)?.[1];
    tag('event', event, {link_domain:host, position:attr(a.dataset.position),
      action_type:event, placement:attr(a.dataset.position) || 'page',
      product_type:event === 'amazon_click' ? 'book' : event === 'play_click' ? 'app' : 'resource',
      product_id:attr(a.dataset.product || asin || (host === 'play.google.com' && target.searchParams.get('id')))});
  }, true);
  let box;
  function sync() {
    const yes = allowed();
    if (box) box.checked = yes;
    tag('consent', 'update', { analytics_storage: yes ? 'granted' : 'denied' });
    if (!yes) {
      for (const name of ['_oh', '_oh_' + id.slice(2), 'oh_ga', 'oh_ga_' + id.slice(2)]) {
        document.cookie = name + '=; Path=/; Max-Age=0; Secure; SameSite=Lax';
      }
    }
  }
  document.addEventListener('DOMContentLoaded', () => {
    // Mandala and Keep render their own choice UI writing the same key.
    if (/^\/apps\/(mandala-art|keep-or-cancel)(\/|$)/.test(location.pathname)) return;
    const label = document.createElement('label');
    label.id = 'hub-analytics-choice';
    label.style.cssText = 'display:block;background:white;color:#18232f;padding:14px;font:16px/1.6 system-ui;text-align:center';
    box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = allowed();
    label.append(box, document.documentElement.lang.startsWith('ar')
      ? ' أوافق على ملفات ارتباط Google Analytics لقياس الزيارات والنقرات في صفحات المنصة المشتركة. من غير موافقة، بتتحسب زيارات مجمعة مجهولة من غير ملفات ارتباط. أقدر ألغي اختياري هنا.'
      : ' Allow Google Analytics cookies to measure visits and clicks on shared Hub pages. Without consent, only anonymous aggregate visits are counted without cookies. Uncheck here to withdraw.');
    document.body.append(label);
    box.onchange = () => {
      try { localStorage.setItem(key, box.checked ? 'yes' : 'no'); }
      catch { box.checked = false; }
      sync();
      dispatchEvent(new CustomEvent('oh-consent'));
    };
  }, { once:true });
  addEventListener('storage', e => { if (!e.key || e.key === key) sync(); });
  addEventListener('oh-consent', sync);
}
const GA4_SNIPPET = '<script>(' + hubChoice.toString() + ')(' + JSON.stringify(GA4_ID) + ');<\/script>';

/* ------------------------------------------------------------------ */
/* legacy origin -> canonical hub link map                             */
/* ------------------------------------------------------------------ */

/*
 * Legacy hostnames that may still appear in <a href> inside the mounted
 * sites. Each maps to its canonical path on https://ossama-hashim.cv.
 * Only a[href] is ever rewritten - images, scripts and stylesheets are
 * left untouched.
 */
const LEGACY_HOSTS = [
  { host: "ossama-hashim.web.app", prefix: "" },
  { host: "samotech.web.app", prefix: "/samotech" },
  { host: "samotech-origin.web.app", prefix: "/samotech" },
  { host: "samotech-mandala-art.web.app", prefix: "/apps/mandala-art" },
  { host: "mandala-origin.web.app", prefix: "/apps/mandala-art" },
  { host: "keep-or-cancel.web.app", prefix: "/apps/keep-or-cancel" },
  { host: "pricehub-eg.web.app", prefix: "/apps/pricehub" },
  { host: "ms-gpo.vercel.app", prefix: "/tools/policyforge" },
  { host: "repo-source-registry.vercel.app", prefix: "/tools/repo-registry" },
  { host: "kdp-cover-fixer.pages.dev", prefix: "/tools/kdp-cover-fixer" }
];

/* GitHub Pages project site: only the /Radio subpath is a legacy origin. */
const LEGACY_GH_HOST = "samotech.github.io";
const LEGACY_GH_BASE = "/Radio";
const LEGACY_GH_PREFIX = "/tools/radio";

/**
 * Rewrites an absolute href on one of the legacy hostnames to its canonical
 * https://ossama-hashim.cv equivalent, preserving subpath, query and hash.
 * Returns null when the value must be left alone.
 */
function rewriteLegacyHref(value) {
  if (!value) return null;

  var raw = value.trim();
  var lower = raw.toLowerCase();
  if (lower.indexOf("http://") !== 0 && lower.indexOf("https://") !== 0) return null;

  var u;
  try {
    u = new URL(raw);
  } catch (e) {
    return null;
  }

  if (u.username || u.password || u.port) return null;
  var host = u.hostname.toLowerCase();
  var base = null;
  var rest = "";

  if (host === LEGACY_GH_HOST) {
    var p = u.pathname;
    var ghBase = LEGACY_GH_BASE.toLowerCase();
    if (p.length < ghBase.length) return null;
    if (p.slice(0, ghBase.length).toLowerCase() !== ghBase) return null;
    var after = p.slice(ghBase.length);
    /* /Radio or /Radio/... only - never the bare github.io root. */
    if (after !== "" && after.charAt(0) !== "/") return null;
    base = LEGACY_GH_PREFIX;
    rest = after;
  } else {
    for (var i = 0; i < LEGACY_HOSTS.length; i++) {
      if (LEGACY_HOSTS[i].host === host) {
        base = LEGACY_HOSTS[i].prefix;
        break;
      }
    }
    if (base === null) return null;
    rest = u.pathname;
    if (rest === "") rest = "/";
    if (rest.charAt(0) !== "/") rest = "/" + rest;
  }

  var out = APEX_URL + base + rest;
  /* collapse any accidental double slash outside the scheme */
  out = out.replace(/([^:])\/{2,}/g, "$1/");

  return out + u.search + u.hash;
}

// URL-valued properties only. Never alter ordinary prose, third-party query strings or proxy targets.
function identityUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return value;
  let u;
  try { u = new URL(value); } catch { return value; }
  if (u.username || u.password || u.port) return value;
  if (u.origin === APEX_URL && MOUNTS.some(m => m.prefix === u.pathname))
    return APEX_URL + u.pathname + '/' + u.search + u.hash;
  const mapped = rewriteLegacyHref(value) || value;
  return mapped === APEX_URL + MANDALA_WEB + 'assets/mandala-og.jpg'
    ? APEX_URL + MANDALA_WEB + 'assets/mandala-icon.jpg' : mapped;
}
const idFields = new Set(['@id','url','image','logo','thumbnailUrl','contentUrl','item','sameAs',
  'mainEntityOfPage','downloadUrl','installUrl','embedUrl','target','urlTemplate']);
const internalTestingLinks = new Set([
  'com.samotech.museum', 'com.samotech.Lucadownloadmanager', 'com.samotech.samotechmultimodelchat'
].map(id => 'https://play.google.com/store/apps/details?id=' + id));
const studioHeadings = new Map([
  ['egypt-travel-guide', 'Egypt Travel Guide'],
  ['luca-download-manager', 'Luca Download Manager'],
  ['samotech-multi-model-chat', 'SamoTech Multi Model Chat'],
  ['vitaldiary', 'VitalDiary — Wellness Journal']
]);
function identities(node, key) {
  if (Array.isArray(node)) return node.map(x => identities(x, key));
  if (node && typeof node === 'object') {
    if (internalTestingLinks.has(node.downloadUrl)) delete node.downloadUrl;
    for (const k of Object.keys(node)) node[k] = identities(node[k], k);
    return node;
  }
  return idFields.has(key) ? identityUrl(node) : node;
}
class SchemaIdentity {
  element(el) {
    this.buf = '';
    this.skip = el.hasAttribute('src');
  }
  text(chunk) {
    if (this.skip) return;
    this.buf += chunk.text;
    if (!chunk.lastInTextNode) { chunk.remove(); return; }
    let text = this.buf;
    try {
      const parsed = JSON.parse(text);
      const before = JSON.stringify(parsed);
      const after = JSON.stringify(identities(parsed));
      if (before !== after) text = after.replace(/</g, '\\u003c');
    } catch { /* retain malformed input byte for byte */ }
    chunk.replace(text, { html:true });
    this.buf = '';
  }
}
class SocialIdentity {
  element(el) {
    const key = el.getAttribute('property') || el.getAttribute('name') || '';
    if (!/^(?:og:(?:url|image(?::(?:secure_)?url)?)|twitter:(?:url|image(?::src)?))$/i.test(key)) return;
    const old = el.getAttribute('content'), value = identityUrl(old);
    if (value !== old) el.setAttribute('content', value);
  }
}
class LegacyLinkRewriter {
  element(element) {
    var value = element.getAttribute("href");
    if (!value) return;
    var fixed = rewriteLegacyHref(value);
    const href = fixed || value;
    if (href === APEX_URL + '/vitaldiary/') fixed = APEX_URL + '/samotech/apps/vitaldiary/';
    if (href === APEX_URL + '/tools/repo-registry' || href === '/tools/repo-registry') fixed = APEX_URL + '/tools/repo-registry/';
    if (fixed) element.setAttribute("href", fixed);
  }
}

/* ------------------------------------------------------------------ */
/* unified hub footer bar                                              */
/* ------------------------------------------------------------------ */

/*
 * Compact, self-contained footer navigation bar appended to the <body> of
 * every mounted sub-site HTML page (never the root hub, /links/, /vitaldiary/
 * or any non-200 response). All URLs are absolute so the bar is immune to
 * the mount-relative URL rewriting.
 */
const HUB_BAR_HTML =
  '<nav id="oh-hub-bar" dir="ltr" aria-label="Ossama Hashim Unified Hub" ' +
  'style="box-sizing:border-box;width:100%;margin:0;padding:10px 16px;background:#0b1110;' +
  'color:#d6d3c9;border-top:1px solid rgba(201,164,92,0.32);font-family:system-ui,-apple-system,' +
  'Segoe UI,Roboto,sans-serif;font-size:13px;line-height:1.4;display:flex;flex-wrap:wrap;' +
  'align-items:center;justify-content:center;gap:4px 14px;text-align:center;position:relative;z-index:10;">' +
  '<span style="color:#c9a45c;font-weight:600;letter-spacing:0.02em;display:inline-flex;align-items:center;min-height:32px;">Ossama Hashim Hub</span>' +
  '<a href="https://ossama-hashim.cv/" style="color:#f5f2ea;text-decoration:none;font-weight:500;display:inline-flex;align-items:center;min-height:32px;padding:6px 4px;">\u2190 Portfolio</a>' +
  '<a href="https://ossama-hashim.cv/samotech/" style="color:#d6d3c9;text-decoration:none;display:inline-flex;align-items:center;min-height:32px;padding:6px 4px;">SamoTech</a>' +
  '<a href="https://ossama-hashim.cv/#apps" style="color:#d6d3c9;text-decoration:none;display:inline-flex;align-items:center;min-height:32px;padding:6px 4px;">Android Apps</a>' +
  '<a href="https://ossama-hashim.cv/#web-tools" style="color:#d6d3c9;text-decoration:none;display:inline-flex;align-items:center;min-height:32px;padding:6px 4px;">Web Tools</a>' +
  '<a href="https://ossama-hashim.cv/books/claude-skills-for-small-business/" style="color:#f5f2ea;text-decoration:none;font-weight:500;display:inline-flex;align-items:center;min-height:32px;padding:6px 4px;">60 Free Claude Skills</a>' +
  '<a href="https://ossama-hashim.cv/links/" style="color:#d6d3c9;text-decoration:none;display:inline-flex;align-items:center;min-height:32px;padding:6px 4px;">All Links</a>' +
  "</nav>";

class BodyHubBarAppender {
  element(element) {
    element.append(HUB_BAR_HTML, { html: true });
  }
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function textResponse(body, contentType, status) {
  return new Response(body, {
    status: status || 200,
    headers: {
      "content-type": contentType,
      "cache-control": contentType.startsWith("application/xml") ? "public, max-age=300" : "public, max-age=3600"
    }
  });
}

function matchMount(pathname) {
  for (var i = 0; i < MOUNTS.length; i++) {
    var mount = MOUNTS[i];
    if (pathname === mount.prefix || pathname.startsWith(mount.prefix + "/")) {
      return mount;
    }
  }
  return null;
}

function isBareMountRoot(pathname) {
  for (var i = 0; i < MOUNTS.length; i++) {
    if (pathname === MOUNTS[i].prefix) return true;
  }
  return false;
}

function isSitemapFile(rest) {
  return SITEMAP_FILE_RE.test(rest);
}

/** Origin base path, e.g. https://samotech.github.io/Radio -> "/Radio" */
function originBasePath(origin) {
  try {
    return new URL(origin).pathname.replace(/\/+$/, "");
  } catch (e) {
    return "";
  }
}

function rewriteLocation(location, mount) {
  var prefix = mount ? mount.prefix : "";
  var origin = mount ? mount.origin : FALLBACK_ORIGIN;

  if (location.indexOf(origin) === 0) {
    try {
      var u = new URL(location);
      var base = originBasePath(origin);
      var rest = u.pathname.slice(base.length) || "/";
      return APEX_URL + prefix + rest + u.search + u.hash;
    } catch (e) {
      /* fall through */
    }
  }

  // root-relative redirect from the upstream -> re-root under the mount
  if (location.charAt(0) === "/" && location.indexOf("//") !== 0) {
    return APEX_URL + prefix + location;
  }

  return location;
}

/**
 * Rewrites a URL attribute so it stays inside the mount prefix.
 *
 * Handles both root-relative ("/styles.css?v=1") and bare relative
 * ("styles.css") values. Relative values are resolved against the current
 * page path first, which is what fixes a mount served without a trailing
 * slash: on /apps/pricehub, "styles.css" resolves to /styles.css and is
 * then re-rooted to /apps/pricehub/styles.css.
 */
function fixUrl(value, prefix, pagePath) {
  if (!value) return null;

  var lower = value.toLowerCase();
  for (var i = 0; i < SKIP_PREFIXES.length; i++) {
    if (lower.indexOf(SKIP_PREFIXES[i]) === 0) return null;
  }
  if (lower.indexOf("http://") === 0 || lower.indexOf("https://") === 0) return null;

  // never rewrite Cloudflare internal endpoints (/cdn-cgi/rum, etc.)
  if (value.indexOf("/cdn-cgi/") === 0 || value.indexOf("cdn-cgi/") === 0) return null;
  if (prefix === "/apps/mandala-art") {
    var mHtml = value.match(/^(?:\/)?(privacy|terms|support|data-deletion)\.html([?#].*)?$/);
    if (mHtml) return "/apps/mandala-art/" + mHtml[1] + "/" + (mHtml[2] || "");
  }

  // already inside the mount
  if (value === prefix || value.indexOf(prefix + "/") === 0) return null;

  if (value.charAt(0) === "/") {
    return prefix + value;
  }

  // bare relative path -> resolve against the current page, then re-root
  try {
    var resolved = new URL(value, APEX_URL + pagePath);
    var path = resolved.pathname;
    if (path === prefix || path.indexOf(prefix + "/") === 0) {
      return path + resolved.search + resolved.hash;
    }
    return prefix + path + resolved.search + resolved.hash;
  } catch (e) {
    return prefix + "/" + value;
  }
}

class UrlFixer {
  constructor(prefix, pagePath) {
    this.prefix = prefix;
    this.pagePath = pagePath;
  }
  element(element) {
    var attrs = ["href", "src", "action"];
    for (var i = 0; i < attrs.length; i++) {
      var value = element.getAttribute(attrs[i]);
      if (!value) continue;
      var fixed = fixUrl(value, this.prefix, this.pagePath);
      if (fixed) element.setAttribute(attrs[i], fixed);
    }
  }
}

class CanonicalRewriter {
  constructor(href) {
    this.href = href;
  }
  element(element) {
    element.setAttribute("href", this.href);
  }
}

/* ------------------------------------------------------------------ */
/* runtime fetch / XHR prefix shim                                     */
/* ------------------------------------------------------------------ */

function buildShimScript(prefix) {
  return (
    "<script>(function(){" +
    "var P=" + JSON.stringify(prefix) + ";" +
    "function fix(u){" +
    "if(typeof u!=='string')return u;" +
    "if(u.charAt(0)!=='/')return u;" +
    "if(u.charAt(1)==='/')return u;" +
    "if(u.indexOf('cdn-cgi/')!==-1)return u;" +
    "if(u===P||u.indexOf(P+'/')===0)return u;" +
    "return P+u;" +
    "}" +
    "var of=window.fetch;" +
    "if(of){window.fetch=function(input,init){" +
    "try{" +
    "if(typeof input==='string'){input=fix(input);}" +
    "else if(input&&typeof input.url==='string'){var f=fix(input.url);if(f!==input.url){input=new Request(f,input);}}" +
    "}catch(e){}" +
    "return of.call(this,input,init);" +
    "};}" +
    "var xo=XMLHttpRequest.prototype.open;" +
    "XMLHttpRequest.prototype.open=function(m,u){" +
    "var a=Array.prototype.slice.call(arguments);" +
    "try{a[1]=fix(u);}catch(e){}" +
    "return xo.apply(this,a);" +
    "};" +
    "})();<\/script>"
  );
}

class HeadShimInjector {
  constructor(script) {
    this.script = script;
  }
  element(element) {
    element.prepend(this.script, { html: true });
  }
}

/** Appends markup at the end of <head>. */
class HeadAppender {
  constructor(html) {
    this.html = html;
  }
  element(element) {
    element.append(this.html, { html: true });
  }
}

/* ------------------------------------------------------------------ */
/* referer-based fallback routing                                      */
/* ------------------------------------------------------------------ */

function isAssetPath(pathname) {
  for (var i = 0; i < ASSET_PREFIXES.length; i++) {
    if (pathname.indexOf(ASSET_PREFIXES[i]) === 0) return true;
  }
  var lower = pathname.toLowerCase();
  for (var j = 0; j < ASSET_EXTENSIONS.length; j++) {
    var ext = ASSET_EXTENSIONS[j];
    if (lower.length > ext.length && lower.slice(-ext.length) === ext) return true;
  }
  return false;
}

function mountFromReferer(referer) {
  if (!referer) return null;
  for (var i = 0; i < MOUNTS.length; i++) {
    var mount = MOUNTS[i];
    var base = APEX_URL + mount.prefix;
    if (
      referer === base ||
      referer.indexOf(base + "/") === 0 ||
      referer.indexOf(base + "?") === 0 ||
      referer.indexOf(base + "#") === 0
    ) {
      return mount;
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* AXO: markdown content negotiation                                   */
/* ------------------------------------------------------------------ */

function parseAccept(header) {
  var out = [];
  if (!header) return out;
  var parts = header.split(",");
  for (var i = 0; i < parts.length; i++) {
    var seg = parts[i].trim();
    if (!seg) continue;
    var bits = seg.split(";");
    var type = bits[0].trim().toLowerCase();
    var q = 1;
    for (var j = 1; j < bits.length; j++) {
      var p = bits[j].trim();
      if (p.indexOf("q=") === 0) {
        var val = parseFloat(p.slice(2));
        if (!isNaN(val)) q = val;
      }
    }
    out.push({ type: type, q: q, i: i });
  }
  return out;
}

/**
 * True when the client asks for text/markdown and does not rank text/html
 * ahead of it. Accept: text/markdown -> true. Accept: text/html, ... -> false.
 */
function wantsMarkdown(request) {
  var accept = request.headers.get("accept");
  if (!accept) return false;

  var entries = parseAccept(accept);
  var md = null;
  var html = null;
  for (var i = 0; i < entries.length; i++) {
    var e = entries[i];
    if (!md && e.type === "text/markdown") md = e;
    if (!html && (e.type === "text/html" || e.type === "application/xhtml+xml")) html = e;
  }

  if (!md || md.q <= 0) return false;
  if (!html) return true;
  if (md.q > html.q) return true;
  if (md.q < html.q) return false;
  return md.i < html.i;
}

function markdown404(pathname) {
  var body =
    "# 404 Not Found \u2014 ossama-hashim.cv\n\n" +
    "The requested path \x60" + pathname + "\x60 does not exist on \x60ossama-hashim.cv\x60.\n\n" +
    "## Discovery & Index\n" +
    "- Agent guide & when-to-use: https://ossama-hashim.cv/llms.txt\n" +
    "- Full structured reference: https://ossama-hashim.cv/llms-full.txt\n" +
    "- Unified XML Sitemap: https://ossama-hashim.cv/sitemap.xml\n" +
    "- Homepage: https://ossama-hashim.cv/\n";

  return new Response(body, {
    status: 404,
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "vary": "Accept"
    }
  });
}

async function llmsTxt(originPath) {
  try {
    var resp = await fetch(FALLBACK_ORIGIN + (originPath || "/llms.txt"), {
      headers: { "X-Hub-Proxy": PROXY_HEADER_VALUE },
      redirect: "follow"
    });
    if (!resp.ok) return markdown404("/");
    var body = await resp.text();
    return new Response(body, {
      status: 200,
      headers: {
        "content-type": "text/markdown; charset=utf-8",
        "vary": "Accept"
      }
    });
  } catch (e) {
    return markdown404("/");
  }
}

/** Adds Accept to Vary, preserving whatever the origin already sent. */
function ensureVaryAccept(headers) {
  var v = headers.get("vary");
  if (!v) {
    headers.set("vary", "Accept, Accept-Encoding");
    return;
  }
  var parts = v.split(",").map(function (s) { return s.trim(); }).filter(function (s) { return s; });
  var hasAccept = false;
  for (var i = 0; i < parts.length; i++) {
    if (parts[i].toLowerCase() === "accept") hasAccept = true;
  }
  if (!hasAccept) parts.unshift("Accept");
  headers.set("vary", parts.join(", "));
}

/* ------------------------------------------------------------------ */
/* sitemaps                                                            */
/* ------------------------------------------------------------------ */

async function sitemapMain() {
  return serveSitemapWithBackup("/sitemap-main.xml", async function () {
    var resp = await fetch(FALLBACK_ORIGIN + "/sitemap.xml", {
      headers: { "X-Hub-Proxy": PROXY_HEADER_VALUE },
      redirect: "follow"
    });
    if (!resp.ok) return null;
    var xml = await resp.text();
    return xml.split(FALLBACK_ORIGIN).join(APEX_URL);
  });
}

/**
 * Proxies any sitemap*.xml under a mount and rewrites its <loc> origin
 * to https://ossama-hashim.cv<mountPrefix>.
 */
async function serveSitemapWithBackup(cacheKeyPath, fetchFn) {
  var cache = caches.default;
  var backupReq = new Request(APEX_URL + "/__sitemap-backup" + cacheKeyPath);
  try {
    var xml = await fetchFn();
    if (xml && xml.indexOf("<loc>") !== -1) {
      try {
        await cache.put(backupReq, new Response(xml, {
          status: 200,
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=604800"
          }
        }));
      } catch (ce) {}
      return textResponse(xml, "application/xml; charset=utf-8");
    }
  } catch (e) {}
  try {
    var cached = await cache.match(backupReq);
    if (cached) {
      var staleXml = await cached.text();
      if (staleXml && staleXml.indexOf("<loc>") !== -1) {
        return new Response(staleXml, {
          status: 200,
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=300",
            "X-Sitemap-Fallback": "stale-cache"
          }
        });
      }
    }
  } catch (ce) {}
  return new Response("Sitemap upstream temporarily unavailable", {
    status: 503,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "Retry-After": "300"
    }
  });
}

async function sitemapForMount(mount, rest) {
  var path = rest || "/sitemap.xml";
  var target = mount.origin + path;
  return serveSitemapWithBackup(mount.prefix + path, async function () {
    var resp = await fetch(target, {
      headers: { "X-Hub-Proxy": PROXY_HEADER_VALUE },
      redirect: "follow"
    });
    if (!resp.ok) return null;
    var xml = await resp.text();
    var origins = [mount.origin].concat(mount.sitemapOrigins || []);
    for (var oi = 0; oi < origins.length; oi++) {
      xml = xml.split(origins[oi]).join(APEX_URL + mount.prefix);
    }
    return xml;
  });
}

/* ------------------------------------------------------------------ */
/* reverse proxy                                                       */
/* ------------------------------------------------------------------ */

/**
 * useFullPath: the request path is already root-level (referer fallback),
 * so it must not be sliced by the mount prefix.
 */

const MANDALA_WEB = "/apps/mandala-art/";
function mandalaLanding(path) {
  return path === MANDALA_WEB + "adult-coloring-app/" || path === MANDALA_WEB + "ar/relaxing-coloring-app/";
}

// Keep the two independently hosted landing pages aligned with the Play release.
// Match version labels only; never change versioned asset paths or newer releases.
function landingCopy(html, path) {
  const language = path.includes("/ar/") ? "ar" : "en";
  return html
    .replace(/(v|إصدار )445\.0\b/g, "$1446.0")
    .replace(/("softwareVersion"\s*:\s*")445\.0"/g, '$1446.0"')
    .replace(/("applicationCategory"\s*:\s*")Art (?:&|&amp;) Design"/g, '$1DesignApplication"')
    .replace(/(<script\b[^>]*type=["']application\/ld\+json["'][^>]*>)([\s\S]*?)(<\/script>)/gi, (whole,start,raw,end) => {
      try {
        const ld = JSON.parse(raw);
        if (ld["@type"] !== "MobileApplication" || ld.inLanguage) return whole;
        ld.inLanguage = language;
        return start + JSON.stringify(ld).replace(/</g,"\\u003c") + end;
      } catch { return whole; }
    })
    .replaceAll("completely offline and ready in seconds with zero account signup", "with offline coloring, local saves and no required account")
    .replaceAll("100% Offline, No Account Needed", "Offline Coloring, No Account Needed")
    .replaceAll("Does Mandala Art work completely offline on Android?", "Can I color and save offline on Android?")
    .replaceAll("Yes. You can browse designs, color by number or freehand, and save finished mandalas directly on your Android device without Wi-Fi or mobile data.", "Yes. You can color and save your work on your Android device without Wi-Fi or mobile data. Ads and some optional features may require an internet connection.")
    .replaceAll("كل ذلك بدون نت وبدون تسجيل حساب", "ويمكنك التلوين والحفظ بدون نت أو تسجيل حساب")
    .replaceAll("يعمل أوفلاين بالكامل", "تلوين وحفظ بدون إنترنت")
    .replaceAll("يعمل بدون إنترنت وبدون حساب", "تلوين بدون إنترنت وبدون حساب")
    .replaceAll("نعم، يعمل تطبيق Mandala Art بالكامل بدون إنترنت على أندرويد، وتُحفظ رسوماتك وتقدمك محليًا على جهازك.", "نعم، يمكنك التلوين وحفظ رسوماتك على جهاز أندرويد بدون إنترنت. قد تحتاج الإعلانات وبعض المزايا الاختيارية إلى اتصال بالإنترنت.");
}

class MandalaPlayLink {
  element(el) {
    try {
      const link = new URL(el.getAttribute("href").replaceAll("&amp;", "&"));
      const position = el.getAttribute("data-position");
      if (link.origin !== "https://play.google.com" || link.pathname !== "/store/apps/details" ||
          link.searchParams.get("id") !== "com.samotech.mandalaart" || link.searchParams.has("referrer") ||
          !/^(hero|bottom)_(ar|en)_landing$/.test(position)) return;
      link.searchParams.set("referrer", new URLSearchParams({
        utm_source:"ossama_hashim_hub", utm_medium:"referral", utm_campaign:"mandala_art", utm_content:position
      }).toString());
      el.setAttribute("href", link.href);
    } catch {}
  }
}

async function proxy(request, mount, url, useFullPath) {
  var pathname = url.pathname;
  var search = url.search;
  var prefix = mount ? mount.prefix : "";
  var origin = mount ? mount.origin : FALLBACK_ORIGIN;

  var rest = mount && !useFullPath ? pathname.slice(prefix.length) : pathname;
  var upstreamPath = rest === "" ? "/" : rest;
  var target = origin + upstreamPath + search;

  var headers = new Headers(request.headers);
  if (mandalaLanding(pathname)) {
    headers.delete("if-none-match");
    headers.delete("if-modified-since");
  }
  headers.set(PROXY_HEADER, PROXY_HEADER_VALUE);
  headers.delete("host");

  var init = { method: request.method, headers: headers, redirect: "manual" };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
  } else if (!request.headers.get("authorization") && !request.headers.get("cookie") && pathname.indexOf("/api/") === -1) {
    var lowerPath = pathname.toLowerCase();
    var isStaticAsset =
      lowerPath.indexOf("/_next/static/") !== -1 ||
      lowerPath.indexOf("/assets/") !== -1 ||
      lowerPath.indexOf("/covers/") !== -1 ||
      lowerPath.indexOf("/icons/") !== -1 ||
      lowerPath.indexOf("/downloads/") !== -1 ||
      /\.(?:css|js|mjs|woff2|webp|png|jpg|jpeg|svg|ico|zip)$/.test(lowerPath);
    if (isStaticAsset) {
      init.cf = { cacheEverything: true, cacheTtl: 86400 };
    } else if (lowerPath.indexOf("/tools/repo-registry/repo/") === 0) {
      init.cf = { cacheEverything: true, cacheTtl: 3600 };
    }
  }

  var upstream;
  try {
    upstream = await fetch(target, init);
  } catch (e) {
    return textResponse("Upstream unavailable", "text/plain; charset=utf-8", 502);
  }

  // AXO: agent-friendly markdown 404s
  if (upstream.status === 404 && wantsMarkdown(request)) {
    return markdown404(pathname);
  }

  var outHeaders = new Headers(upstream.headers);
  outHeaders.delete("content-encoding");
  outHeaders.delete("content-length");
  outHeaders.delete("transfer-encoding");

  // AXO: homepage always advertises Accept negotiation
  if (pathname === "/" || pathname === "/index.html") {
    ensureVaryAccept(outHeaders);
  }

  var location = outHeaders.get("location");
  if (location) outHeaders.set("location", rewriteLocation(location, mount));

  var contentType = (outHeaders.get("content-type") || "").toLowerCase();
  var isHtml = contentType.indexOf("text/html") !== -1;

  // Only public directory documents. Never process catalog records or user text.
  const directory = pathname === "/samotech/llms.txt" || pathname === "/tools/radio/llms.txt";
  if (directory && request.method === "GET" && upstream.status === 200 &&
      contentType.startsWith("text/plain") && upstream.body) {
    let doc = await upstream.text();
    doc = doc.replace(/(^|[\s(])(https:\/\/[^\s)]+)/gm, (token, lead, value) => {
      if (/[?@]/.test(value)) return token;
      let parsed;
      try { parsed = new URL(value); } catch { return token; }
      const allowed = pathname === "/tools/radio/llms.txt"
        ? parsed.host === LEGACY_GH_HOST && parsed.pathname.startsWith("/Radio/")
        : ["samotech.web.app","samotech-mandala-art.web.app","keep-or-cancel.web.app",
           "ossama-hashim.web.app"].includes(parsed.host);
      return allowed ? lead + identityUrl(value) : token;
    });
    if (pathname === "/samotech/llms.txt") {
      doc = doc.replace('listing in 87 languages, interface in 11', 'available in more than 70 languages according to Google Play');
    }
    outHeaders.delete("etag");
    outHeaders.delete("last-modified");
    return new Response(doc, { headers:outHeaders });
  }

  if (isHtml && upstream.status === 200 && mandalaLanding(pathname)) {
    outHeaders.delete("etag");
    outHeaders.delete("last-modified");
    if (!/private|no-store|no-cache/i.test(outHeaders.get("cache-control") || "")) {
      outHeaders.set("cache-control", "public, max-age=0, must-revalidate");
    }
  }

  // Eligible HTML gets the opt-in choice; mounted sites also get
  // the URL fixer, canonical rewrite and the runtime fetch/XHR shim.
  if (isHtml && request.method !== "HEAD" && upstream.body) {
    var rewriter = new HTMLRewriter();
    var body = upstream.body;
    const appSlug = pathname.match(/^\/samotech\/apps\/([a-z-]+)\/$/)?.[1];
    const studioDetail = studioHeadings.has(appSlug) || appSlug === 'mandala-art' || appSlug === 'keep-or-cancel';
    const interactive = ['view', 'page', 'app'].some(key => url.searchParams.has(key));
    if (upstream.status === 200 && studioDetail && !interactive) {
      // Replace only the two known static fallback headings. Leave app-specific updates alone.
      body = await upstream.text();
      if (studioHeadings.has(appSlug)) body = body.replace(/(<h1(?: style="font-size:24px")?>)(?:SamoTech — Android Apps &amp; Google Play Compliance Portal|Mandala Art, Keep or Cancel &amp; VitalDiary — the main SamoTech apps)<\/h1>/, '$1' + studioHeadings.get(appSlug) + '</h1>');
      // Known legacy hub bundle overwrites the static canonical and restores test-store links.
      // Keep its interactive routes and all other module hashes intact.
      const oldShell = '<script type="module" crossorigin src="/assets/index-Ciw0Z0G0.js"></script>';
      if (body.includes(oldShell) && body.includes('<section class="prose"') && body.includes('<h1')) {
        body = body.replace(oldShell, '');
        if (studioHeadings.has(appSlug) && appSlug !== 'vitaldiary') {
          const app = studioHeadings.get(appSlug);
          body = body.replace('</h1>', '</h1><p>Internal testing · No public download. ' +
            '<a style="text-decoration:underline" href="mailto:support@ossama-hashim.cv?subject=' + encodeURIComponent(app + ' tester enquiry') +
            '">Ask SamoTech about testing or support</a>. Access is by invitation.</p>');
        }
        if (appSlug === 'mandala-art') {
          body = body.replace('store listing in 87 languages and app interface in 86 language and regional choices', 'available in more than 70 languages');
        }
      }
    }
    if (upstream.status === 200 && mandalaLanding(pathname)) {
      body = landingCopy(await upstream.text(), pathname);
      rewriter.on("a[data-position][href]", new MandalaPlayLink());
    }

    rewriter.on('meta[content]', new SocialIdentity())
      .on('script[type="application/ld+json"]', new SchemaIdentity());
    if (mount) {
      var canonical = APEX_URL + pathname;
      rewriter
        .on("a[href]", new LegacyLinkRewriter())
        .on('link[rel="alternate"][href]', new LegacyLinkRewriter())
        .on("[href]", new UrlFixer(prefix, pathname))
        .on("[src]", new UrlFixer(prefix, pathname))
        .on("[action]", new UrlFixer(prefix, pathname))
        .on('link[rel="canonical"]', new CanonicalRewriter(canonical))
        .on("head", new HeadShimInjector(buildShimScript(prefix)));

      // Unified hub footer bar: mounted sub-sites only, successful HTML only.
      if (upstream.status === 200) {
        rewriter.on("body", new BodyHubBarAppender());
      }
    }

    /* Radio and KDP Academy measure into the Hub property from their own
       Consent Mode scripts; injecting here would double-count page views. */
    var useOwnPrivacyPolicy = pathname === "/tools/radio" ||
      pathname.startsWith("/tools/radio/") ||
      pathname === "/tools/kdp-cover-fixer" ||
      pathname.startsWith("/tools/kdp-cover-fixer/");
    if (!useOwnPrivacyPolicy && upstream.status === 200 && !/\/(admin|merchant|invite)(\/|$)/.test(pathname)) {
      rewriter.on("head", new HeadAppender(GA4_SNIPPET));
    }
    if (pathname === "/" || pathname === "/index.html") {
      outHeaders.append("Link", '</llms.txt>; rel="alternate"; type="text/markdown", </brand-facts.json>; rel="describedby"; type="application/json"');
    } else if (pathname === "/books/claude-skills-for-small-business/" || pathname === "/books/claude-skills-for-small-business") {
      ensureVaryAccept(outHeaders);
      outHeaders.append("Link", '</books/claude-skills-for-small-business/llms.txt>; rel="alternate"; type="text/markdown", </books/claude-skills-for-small-business/manifest.json>; rel="describedby"; type="application/json"');
    }

    return rewriter.transform(
      new Response(body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: outHeaders
      })
    );
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: outHeaders
  });
}

/* ------------------------------------------------------------------ */
/* entrypoint                                                          */
/* ------------------------------------------------------------------ */

export default {
  async fetch(request) {
    var url = new URL(request.url);
    var pathname = url.pathname;
    var search = url.search;

    // 1. canonicalize www -> apex
    if (url.hostname === WWW_HOST) {
      return Response.redirect(APEX_URL + pathname + search, 301);
    }

    // 2. edge compliance & SEO files
    if (pathname === "/app-ads.txt" || pathname === "/ads.txt") {
      return textResponse(ADMOB_LINE, "text/plain; charset=utf-8");
    }
    if (pathname === "/robots.txt") {
      return textResponse(ROBOTS_TXT, "text/plain; charset=utf-8");
    }
    if (pathname === "/sitemap.xml") {
      return textResponse(SITEMAP_INDEX, "application/xml; charset=utf-8");
    }
    if (pathname === "/sitemap-main.xml") {
      return sitemapMain();
    }

    // 3. bare mount root -> trailing slash (kills the double-prefix bug)
    if (isBareMountRoot(pathname)) {
      return Response.redirect(APEX_URL + pathname + "/" + search, 301);
    }

    // 4. per-mount sitemaps - any sitemap*.xml below the mount
    var mount = matchMount(pathname);
    if (mount) {
      var mountRest = pathname.slice(mount.prefix.length);
      if (isSitemapFile(mountRest)) {
        return sitemapForMount(mount, mountRest);
      }
    }

    // 5. legacy /mandala alias (single-hop trailing slash)
    if (pathname === "/mandala" || pathname.indexOf("/mandala/") === 0) {
      var suffix = pathname.slice("/mandala".length) || "/";
      return Response.redirect(APEX_URL + "/apps/mandala-art" + suffix + search, 301);
    }

    // 5b. legacy /vitaldiary alias
    if (pathname === "/vitaldiary" || pathname.indexOf("/vitaldiary/") === 0) {
      return Response.redirect(APEX_URL + "/samotech/apps/vitaldiary/" + search, 301);
    }

    // 5c. Prevent 404 noise from cached pages sending /<mount>/cdn-cgi/rum
    if (/^\/(?:samotech|apps\/[^/]+|tools\/[^/]+)\/cdn-cgi\/rum\/?$/.test(pathname)) {
      return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
    }

    // 5d. Legacy Mandala locale & historical pre-fix PriceHub redirects (301)
    var EXACT_REDIRECTS = {
      "/apps/pricehub/phones": "/apps/pricehub/category/phones",
      "/apps/pricehub/phones/": "/apps/pricehub/category/phones",
      "/apps/pricehub/category/electronics": "/apps/pricehub/category/laptops-pc",
      "/apps/pricehub/category/electronics/": "/apps/pricehub/category/laptops-pc",
      "/apps/pricehub/category/appliances": "/apps/pricehub/category/tvs-appliances",
      "/apps/pricehub/category/appliances/": "/apps/pricehub/category/tvs-appliances",
      "/apps/pricehub/budget/fashion-under-1k": "/apps/pricehub/budget/fashion-under-1000",
      "/apps/pricehub/budget/fashion-under-1k/": "/apps/pricehub/budget/fashion-under-1000",
      "/apps/pricehub/budget/fashion-sneakers": "/apps/pricehub/budget/sneakers-shoes-egypt",
      "/apps/pricehub/budget/fashion-sneakers/": "/apps/pricehub/budget/sneakers-shoes-egypt",
      "/apps/mandala-art/sk/data-deletion": "/apps/mandala-art/data-deletion/",
      "/apps/mandala-art/sk/data-deletion/": "/apps/mandala-art/data-deletion/",
      "/apps/mandala-art/be/guide": "/apps/mandala-art/guide/",
      "/apps/mandala-art/be/guide/": "/apps/mandala-art/guide/",
      "/product/cf46fcecd9cb2162": "/apps/pricehub/product/cf46fcecd9cb2162",
      "/product/6dc0177661e2616b": "/apps/pricehub/product/6dc0177661e2616b",
      "/guides/phones-egypt": "/apps/pricehub/guides/phones-egypt",
      "/category/phones": "/apps/pricehub/category/phones",
      "/tools/cash-vs-installment": "/apps/pricehub/tools/cash-vs-installment"
    };
    if (EXACT_REDIRECTS[pathname]) {
      return Response.redirect(APEX_URL + EXACT_REDIRECTS[pathname] + search, 301);
    }

    // 6. AXO: markdown content negotiation on homepage & flagship book page
    if ((pathname === "/" || pathname === "/index.html") && request.method === "GET") {
      if (wantsMarkdown(request)) {
        return llmsTxt("/llms.txt");
      }
    }
    if ((pathname === "/books/claude-skills-for-small-business" || pathname === "/books/claude-skills-for-small-business/") && request.method === "GET") {
      if (wantsMarkdown(request)) {
        return llmsTxt("/books/claude-skills-for-small-business/llms.txt");
      }
    }

    // 7. referer fallback: root-level asset/API request belonging to a mount
    if (!mount && isAssetPath(pathname)) {
      var refMount = mountFromReferer(request.headers.get("referer"));
      if (refMount) {
        return proxy(request, refMount, url, true);
      }
    }

    // 8. reverse proxy (mount, or fallback origin)
    return proxy(request, mount, url, false);
  }
};
