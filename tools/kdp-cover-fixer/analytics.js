(() => {
  const measurementId = 'G-Q0JDCHJVJL';
  const preferenceKey = 'oh.hub.analytics.v1';
  const legacyKey = 'kdp-analytics-preference';
  let enabled = false;
  let consent;
  let prompt;
  function readSharedPreference(migrateLegacy = false) {
    try {
      const shared = localStorage.getItem(preferenceKey);
      if (shared === 'yes') return 'granted';
      if (shared === 'no') return 'denied';
      if (!migrateLegacy || shared !== null) return undefined;
      const legacy = localStorage.getItem(legacyKey);
      if (legacy === 'granted' || legacy === 'denied') {
        localStorage.setItem(preferenceKey, legacy === 'granted' ? 'yes' : 'no');
        return legacy;
      }
    } catch {}
  }
  consent = readSharedPreference(true);

  function sanitizedUrl(value, campaign = false) {
    try {
      const url = new URL(value);
      if (!['http:', 'https:'].includes(url.protocol)) return '';
      const clean = new URL(url.origin + url.pathname);
      if (campaign) {
        for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) {
          const value = url.searchParams.get(key);
          if (value && /^[a-z0-9 _-]{1,80}$/i.test(value)) clean.searchParams.set(key, value);
        }
      }
      return clean.href;
    } catch {
      return '';
    }
  }

  function start() {
    if (enabled) return;
    enabled = true;
    window.dataLayer = window.dataLayer || [];
    if (!window.gtag) window.gtag = function () { window.dataLayer.push(arguments); };
    if (!window.__ohConsentDefault) {
      window.__ohConsentDefault = 1;
      window.gtag('consent', 'default', {ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',functionality_storage:'granted',security_storage:'granted',wait_for_update:500});
      window.gtag('set', 'ads_data_redaction', true);
      window.gtag('set', 'url_passthrough', true);
      if (consent === 'granted') window.gtag('consent', 'update', { analytics_storage: 'granted' });
    }
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      cookie_prefix: 'oh',
      cookie_domain: 'none',
      cookie_path: '/',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      send_page_view: false,
      page_location: sanitizedUrl(location.href, true),
      page_referrer: sanitizedUrl(document.referrer)
    });
    window.gtag('event', 'page_view');
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.append(script);
  }

  function clearAnalyticsCookies() {
    // Clear only this property's known cookie names and KDP's old property.
    // Never delete the generic _ga cookie, which may belong to another property.
    for (const name of ['_oh', '_oh_' + measurementId.slice(2), 'oh_ga', 'oh_ga_' + measurementId.slice(2), '_ga_' + measurementId.slice(2), '_ga_2CSX7LQQ7B']) {
      for (const domain of ['', '; Domain=' + location.hostname]) {
        document.cookie = name + '=; Path=/; Max-Age=0; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '') + domain;
      }
    }
  }

  function setPreference(value) {
    consent = value;
    try { localStorage.setItem(preferenceKey, value === 'granted' ? 'yes' : 'no'); localStorage.setItem(legacyKey, value); } catch {}
    start();
    window.gtag('consent', 'update', { analytics_storage: value });
    if (value === 'denied') clearAnalyticsCookies();
    dispatchEvent(new CustomEvent('oh-consent'));
    prompt.hidden = true;
  }

  function syncPreference() {
    const next = readSharedPreference();
    if (next === consent) return;
    consent = next;
    if (enabled) window.gtag('consent', 'update', { analytics_storage: next === 'granted' ? 'granted' : 'denied' });
    if (next !== 'granted') clearAnalyticsCookies();
    if (prompt && next) prompt.hidden = true;
  }

  addEventListener('storage', event => {
    if (event.key === preferenceKey || event.key === null) syncPreference();
  });
  addEventListener('oh-consent', syncPreference);

  function track(event, payload) {
    if (!enabled) return;
    window.gtag('event', event, payload);
  }

  window.trackKdpCheck = tool => track('file_check', { tool });
  const ar = document.documentElement.lang === 'ar';

  prompt = document.createElement('section');
  prompt.className = 'analytics-prompt';
  prompt.setAttribute('aria-label', ar ? 'خيارات التحليلات' : 'Analytics choices');
  prompt.hidden = true;
  // Denied-by-default cookieless pings run before a choice; the question can wait.
  if (consent !== 'granted' && consent !== 'denied') {
    const show = () => { if (scrollY < innerHeight * 0.8) return; removeEventListener('scroll', show); if (consent !== 'granted' && consent !== 'denied') prompt.hidden = false; };
    addEventListener('scroll', show, { passive: true });
  }
  const text = document.createElement('p');
  text.textContent = ar ? 'هل تسمح بملفات ارتباط Google Analytics لقياس الزيارات؟ من غير موافقة بتتحسب زيارات مجمعة مجهولة من غير ملفات ارتباط. لا نرسل ملفاتك أبدًا.' : 'Allow Google Analytics cookies to measure visits? Without consent, only anonymous aggregate visits are counted without cookies. Your files are never sent.';
  const accept = document.createElement('button');
  accept.type = 'button';
  accept.textContent = ar ? 'أسمح' : 'Allow';
  accept.addEventListener('click', () => setPreference('granted'));
  const decline = document.createElement('button');
  decline.type = 'button';
  decline.textContent = ar ? 'لا، شكرًا' : 'No thanks';
  decline.addEventListener('click', () => setPreference('denied'));
  prompt.append(text, accept, decline);
  document.body.append(prompt);

  for (const link of document.querySelectorAll('[data-analytics-preferences]')) {
    link.addEventListener('click', () => {
      prompt.hidden = !prompt.hidden;
      if (!prompt.hidden) accept.focus();
    });
  }
  if (consent !== 'granted') clearAnalyticsCookies();
  start();
})();
