/**
 * PriceHub Egypt — Lightweight Shared Navigation Drawer & Static-Page GA4 Outbound Tracker
 * External script (zero inline script dependency, 0 CSP violations, zero PII).
 */
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  function initMobileNavDrawer() {
    const toggleBtn = document.getElementById('mobile-menu-toggle-btn');
    const drawer = document.getElementById('mobile-nav-drawer');
    if (!toggleBtn || !drawer || toggleBtn.dataset.bound === 'true') return;
    toggleBtn.dataset.bound = 'true';

    function closeDrawer() {
      drawer.classList.add('hidden');
      toggleBtn.setAttribute('aria-expanded', 'false');
    }

    function openDrawer() {
      drawer.classList.remove('hidden');
      toggleBtn.setAttribute('aria-expanded', 'true');
    }

    toggleBtn.addEventListener('click', function () {
      const isOpen = !drawer.classList.contains('hidden');
      if (isOpen) closeDrawer();
      else openDrawer();
    });

    const closeBtn = drawer.querySelector('#mobile-drawer-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', closeDrawer);
    }

    drawer.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        closeDrawer();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !drawer.classList.contains('hidden')) {
        closeDrawer();
        toggleBtn.focus();
      }
    });
  }

  function isAmazonEgHost(href) {
    try {
      const u = new URL(href);
      const host = u.hostname.toLowerCase();
      return (u.protocol === 'https:' || u.protocol === 'http:') && (host === 'amazon.eg' || host.endsWith('.amazon.eg'));
    } catch {
      return false;
    }
  }

  function initStaticAffiliateTracking() {
    // Only bind on static pages where catalog.js is NOT running to avoid duplicate events
    if (window.__PRICEHUB_SPA_ACTIVE__) return;
    document.addEventListener('click', function (e) {
      const anchor = e.target.closest('a[href]');
      if (!anchor || window.__PRICEHUB_SPA_ACTIVE__) return;
      const href = anchor.getAttribute('href');
      if (!href || !isAmazonEgHost(href)) return;
      if (typeof window.gtag !== 'function') return;

      const pageSlug = (window.location.pathname || '/').replace(/\.html$/, '') || '/';
      const category = anchor.dataset.productCategory || anchor.dataset.guideCategory || 'general';
      const offerType = anchor.dataset.offerType || 'guide_amazon_check';

      try {
        if (pageSlug.includes('/guides/')) return window.gtag('event', 'guide_amazon_click', {
          offer_type: offerType,
          page_slug: pageSlug,
          product_category: category,
          is_affiliate: true,
          affiliate_network: 'amazon_eg'
        });
        window.gtag('event', 'retailer_offer_click', {
          retailer: anchor.dataset.outboundRetailer || 'Amazon Egypt',
          offer_type: offerType,
          product_category: category,
          is_affiliate: true,
          affiliate_network: 'amazon_eg'
        });
      } catch {
        // Never block outbound navigation
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initMobileNavDrawer();
      initStaticAffiliateTracking();
    });
  } else {
    initMobileNavDrawer();
    initStaticAffiliateTracking();
  }
})();
