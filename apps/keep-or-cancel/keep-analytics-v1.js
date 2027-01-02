/* Website-only Advanced Consent Mode. Never used by the Android app. */
(() => {
  "use strict";
  if (window.__keepWebAnalyticsInitialized) return;
  window.__keepWebAnalyticsInitialized = true;
  const id = "G-Q0JDCHJVJL";
  const key = "oh.hub.analytics.v1";
  const mount = "/apps/keep-or-cancel";
  const paths = new Set(["/", "/privacy", "/support", "/testers"]);
  const base = location.pathname.startsWith(mount + "/") || location.pathname === mount ? mount : "";
  const relative = (location.pathname.slice(base.length) || "/").replace(/\.html$/, "").replace(/\/$/, "") || "/";
  // Legacy mirrors redirect to canonical Hub before measuring.
  if (!paths.has(relative) || ["keep-or-cancel.web.app", "keep-or-cancel.firebaseapp.com"].includes(location.hostname)) return;
  const panel = document.getElementById("keep-analytics-choice");
  if (!panel) return;
  const status = panel.querySelector("[data-analytics-status]");
  const allow = panel.querySelector("[data-analytics-allow]");
  const deny = panel.querySelector("[data-analytics-deny]");
  // The Hub Worker may own the GA tag. Its inline head script executes before this
  // deferred local script; cooperate through the documented shared consent event.
  const delegated = !!base && !!window.__ohUnifiedGa;
  const conflictingTag = !delegated && (typeof window.gtag === "function" ||
    document.querySelector('script[src*="googletagmanager.com/gtag/js"]') || window.__ohUnifiedGa);
  const canonical = "https://ossama-hashim.cv" + mount + relative;
  // On the canonical Hub, a local fallback uses the Worker's host-only cookie
  // namespace and root path to preserve a unified client identity if the edge
  // tag is unavailable. Unrelated standalone hosts retain separate cookies.
  const onHub = location.hostname === "ossama-hashim.cv";
  const cookiePrefix = onHub ? "oh" : "keepweb";
  const cookiePath = onHub ? "/" : base ? base + "/" : "/";
  let granted = false;
  let started = false;
  let withdrawnUnsaved = false;
  panel.hidden = false;
  function choice() {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function save(value) {
    try { localStorage.setItem(key, value); return localStorage.getItem(key) === value; }
    catch { return false; }
  }
  function reflect(message) {
    allow.disabled = !!conflictingTag || granted;
    deny.disabled = !!conflictingTag;
    deny.textContent = granted ? "Withdraw analytics cookie permission" : "Keep analytics cookies off";
    status.textContent = message || (conflictingTag ? "Analytics preference unavailable." :
      granted ? "Analytics cookies allowed." : "Analytics cookies off; cookieless measurement remains enabled.");
  }
  function clearCookies() {
    for (const name of ["_" + cookiePrefix, "_" + cookiePrefix + "_" + id.slice(2), cookiePrefix + "_ga", cookiePrefix + "_ga_" + id.slice(2)]) {
      document.cookie = name + "=; Max-Age=0; Path=" + cookiePath + "; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
    }
  }
  function update(next) {
    if (!started || next === granted) return;
    granted = next;
    window.gtag("consent", "update", { analytics_storage: next ? "granted" : "denied" });
    if (!next) clearCookies();
    reflect();
  }
  function start() {
    if (started || conflictingTag) return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = gtag;
    // Advanced mode loads the tag even when analytics_storage is denied.
    // No ad measurement or URL passthrough; default before loading the tag.
    gtag("consent", "default", {
      analytics_storage:"denied", ad_storage:"denied", ad_user_data:"denied", ad_personalization:"denied",
      functionality_storage:"granted", security_storage:"granted"
    });
    gtag("set", "ads_data_redaction", true);
    gtag("set", "url_passthrough", false);
    if (choice() === "yes") update(true);
    else clearCookies();
    const ALLOWED_ATTR_PARAMS = [
      "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
      "gclid", "fbclid", "msclkid"
    ];
    function buildPageLocation() {
      const incoming = new URLSearchParams(location.search);
      const kept = new URLSearchParams();
      for (const k of ALLOWED_ATTR_PARAMS) {
        const v = incoming.get(k);
        if (v) kept.set(k, v);
      }
      const qs = kept.toString();
      return qs ? canonical + "?" + qs : canonical;
    }
    function getReferrerOrigin() {
      if (!document.referrer) return "";
      try {
        const u = new URL(document.referrer);
        return u.protocol === "http:" || u.protocol === "https:" ? u.origin + "/" : "";
      } catch {
        return "";
      }
    }
    const context = { page_location: buildPageLocation(), page_referrer: getReferrerOrigin() };
    gtag("set", context);
    gtag("js", new Date());
    gtag("config", id, {
      ...context, send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_prefix: cookiePrefix, cookie_domain: "none", cookie_path: cookiePath
    });
    gtag("event", "page_view", { ...context, send_to: id });
    const loader = document.createElement("script");
    loader.async = true;
    loader.referrerPolicy = "no-referrer";
    loader.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.append(loader);
    reflect();
  }
  if (delegated) {
    function reflectShared() { granted = choice() === "yes"; reflect(); }
    function notifyShared() { window.dispatchEvent(new CustomEvent("oh-consent")); reflectShared(); }
    allow.addEventListener("click", () => {
      if (save("yes")) notifyShared();
      else reflect("Your browser could not save the shared cookie choice.");
    });
    deny.addEventListener("click", () => {
      if (!save("no")) {
        try { localStorage.removeItem(key); } catch {}
      }
      if (choice() !== "yes") notifyShared();
      else reflect("Your browser could not save the shared cookie withdrawal. Clear the site's saved analytics preference to withdraw.");
    });
    window.addEventListener("storage", e => { if (!e.key || e.key === key) reflectShared(); });
    window.addEventListener("oh-consent", reflectShared);
    window.addEventListener("pageshow", reflectShared);
    reflectShared();
    return;
  }
  allow.addEventListener("click", () => {
    if (save("yes")) { withdrawnUnsaved = false; update(true); }
    else reflect("Analytics cookies remain off. Your browser could not save the choice.");
  });
  deny.addEventListener("click", () => {
    const saved = save("no");
    if (!saved) {
      try { localStorage.removeItem(key); } catch {}
    }
    withdrawnUnsaved = !saved && choice() === "yes";
    update(false);
    clearCookies();
    reflect(saved || choice() !== "yes" ? undefined : "Analytics cookies disabled on this page. Your browser could not save the choice; clear this site's saved analytics preference before reopening it.");
  });
  function sync() { if (started) update(!withdrawnUnsaved && choice() === "yes"); else start(); }
  window.addEventListener("storage", e => { if (!e.key || e.key === key) sync(); });
  window.addEventListener("pageshow", sync);
  start();
})();
