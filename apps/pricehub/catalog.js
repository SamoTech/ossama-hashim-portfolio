import {
  CATEGORIES, currentOffers, selectFeaturedComparisons, getHistoricalPriceObservation, hasSubstantiveHistoricalRecord,
  EGYPT_GOVERNORATES,
  MERCHANT_STATUSES,
  MERCHANT_TYPES,
  OFFER_AVAILABILITY,
  upgradeMerchantRecord,
  mergeMerchantsRegistry,
  computeCoverageReport,
  ingestOffersBatch,
  parseCsv,
  parseProductHtmlSample,
  isStoreSearchUrl,
  isStoreSearchOffer,
  isDirectVerifiedOffer,
  splitProductOffers,
  getLowestAvailableCashPrice,
  getLastKnownArchivedPrice,
  evaluateOfferFreshness,
  formatOfferAgeAr,
  MAX_VERIFIED_OFFER_AGE_HOURS,
  getProductLatestTimestamp,
  filterCatalogProducts,
  evaluateServerVerifiedAccess,
  AMAZON_EG_AFFILIATE_TAG,
  AMAZON_EG_DISCLOSURE_AR,
  AMAZON_EG_DISCLOSURE_EN,
  isAmazonEgyptUrl,
  decorateAffiliateUrl,
  buildAmazonEgyptSearchUrl,
  buildCleanAmazonEgyptQuery,
  resolveVerifiedAmazonEgyptProductUrl,
  QUICK_BUDGET_PRESETS,
  getBudgetPresetsForCategory,
  getContextualFilterConfig,
  AMAZON_LIVE_CATEGORIES,
  VALID_TECH_CATEGORIES,
  resolveCategoryId,
  getCategoryMeta,
  buildBrandSlug,
  sanitizeImageUrl,
  formatWarrantyLabelAr,
  WARRANTY_LABELS_AR,
  evaluateWatchlistState,
  PRODUCT_TYPE_LABELS_AR,
  classifyProductType,
  findCompatibleAlternatives,
  analyzePriceHistory,
  evaluateProductSavings
} from './lib/pricehub-core.mjs?v=cb7edd1b26ca';
import {
  evaluateProductPerformance,
  getBrandServiceInfo,
  computeBudgetWindow,
  USAGE_PRESETS,
  explainTopChoiceAr,
  classifyElectronicsSubType
} from './lib/decision-engine.mjs?v=cb7edd1b26ca';

const CATEGORY_LABELS = Object.fromEntries(CATEGORIES.map(c => [c.id,c.nameAr]));
const CONDITION_LABELS = {new:'جديد',used:'مستعمل',refurbished:'مجدد'};
const WARRANTY_LABELS = {
  ...WARRANTY_LABELS_AR,
  international: 'ضمان دولي',
  local_official: 'ضمان محلي رسمي',
  store_warranty: 'ضمان المتجر',
  seller: 'ضمان البائع',
  unverified: 'تحقق من الضمان لدى المتجر',
  none: 'بدون ضمان'
};
function formatDateAr(value) {
  const d = value?.toDate?.() ?? new Date(value);
  return Number.isFinite(d.getTime()) ? dateFmt.format(d) : 'غير محدد';
}
// Availability is time-dependent, not a property of a cached catalog array.
function summarizeCatalogAvailability(catalog, nowMs = Date.now()) {
  const stores = new Set();
  let multiStoreCount = 0;
  for (const product of catalog) {
    const productStores = new Set(currentOffers(product.offers || [], { nowMs })
      .map(o => String(o.merchantId || o.retailer || '').toLowerCase()).filter(Boolean));
    for (const store of productStores) stores.add(store);
    if (productStores.size >= 2) multiStoreCount++;
  }
  return { storeCount: stores.size, multiStoreCount, totalProducts: catalog.length };
}
function snapshotCount(summary, key) {
  const count = summary?.[key];
  return Number.isInteger(count) && count >= 0 ? count : '—';
}
function storeAvailabilityCopy() {
  if (state.fullCatalogLoaded) {
    return `بعروض متاحة الآن: ${summarizeCatalogAvailability(state.catalog).storeCount} متاجر`;
  }
  const snapshot = state.homeSummary;
  const timestamp = Date.parse(snapshot?.generatedAt || '');
  const dated = Number.isFinite(timestamp) && timestamp <= Date.now()
    ? ` · لقطة ${formatDateAr(timestamp)}` : ' · تاريخ اللقطة غير محدد';
  return `بعروض متاحة وقت إعداد اللقطة: ${snapshotCount(snapshot?.storeSummary, 'merchantsWithAvailableOffers')} متاجر${dated}`;
}
function overviewAvailabilityCopy() {
  if (state.fullCatalogLoaded) {
    const m = summarizeCatalogAvailability(state.catalog);
    return `${m.multiStoreCount} منتجًا بمقارنة متاحة الآن بين متجرين أو أكثر · إجمالي ${m.totalProducts} نسخة`;
  }
  const snapshot = state.homeSummary;
  return `${snapshotCount(snapshot, 'multiStoreLiveCount')} منتجًا بمقارنة وقت إعداد اللقطة (وليست عروضًا مؤكدة الآن) · إجمالي ${snapshotCount(snapshot, 'totalProducts')} نسخة`;
}
function updateHomeAvailabilityAfterWarm() {
  if (!state.fullCatalogLoaded) return;
  const storeNode = document.querySelector('#store-availability-summary');
  if (storeNode) storeNode.textContent = storeAvailabilityCopy();
  if ((getActiveRoute() === '/' || getActiveRoute() === '') && state.browseMode === 'overview' && !hasAnyActiveCatalogFilter()) {
    const status = document.querySelector('#status');
    if (status) status.textContent = overviewAvailabilityCopy();
    const results = document.querySelector('#results');
    const container = document.querySelector('#app-view');
    if (status && results && container && !results.contains(document.activeElement)) {
      renderHomepageOverview(container, status, results);
    }
  }
}
function catalogSummary(products) {
  const offers = products.flatMap(p => currentOffers(p.offers || []));
  const shops = new Set(offers.map(o => o.merchantId)).size;
  const last = Math.max(0,...products.flatMap(p => (p.offers||[]).map(o => Date.parse(o.checkedAt)||0)));
  return offers.length ? `آخر رصد ${formatDateAr(last)} · ${offers.length} عرض متاح خلال ٤٨ ساعة من ${shops} متاجر` :
    'لا توجد أسعار مؤكدة خلال آخر ٤٨ ساعة. الأسعار المعروضة للأرشيف فقط.';
}

if (typeof window !== 'undefined') {
  window.__PRICEHUB_SPA_ACTIVE__ = true;
}

function getActiveAmazonEgTag() {
  const cfg = state?.homepageConfig?.affiliatePrograms?.amazonEgypt;
  if (cfg && cfg.enabled === false) return null;
  return (cfg && typeof cfg.trackingId === 'string' && cfg.trackingId.trim()) || AMAZON_EG_AFFILIATE_TAG;
}

function getMerchantAffiliateTemplate(merchantId) {
  if (!merchantId) return null;
  const templates = state?.homepageConfig?.affiliatePrograms?.merchantTemplates;
  if (!templates || typeof templates !== 'object') return null;
  const entry = templates[merchantId];
  if (!entry || entry.enabled !== true || typeof entry.template !== 'string' || !entry.template.includes('{url}')) {
    return null;
  }
  return entry.template;
}

function getSafeOutboundHref(rawUrl, merchantId = null) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== 'https:') return null;
    const tag = getActiveAmazonEgTag();
    let finalHref = tag ? decorateAffiliateUrl(u.href, { amazonEgTag: tag }) : u.href;
    const tpl = getMerchantAffiliateTemplate(merchantId);
    if (tpl && !isAmazonEgyptUrl(finalHref)) {
      const wrapped = tpl.replace(/\{url\}/g, encodeURIComponent(finalHref));
      const wu = new URL(wrapped);
      if (wu.protocol === 'https:') finalHref = wu.href;
    }
    return finalHref;
  } catch {
    return null;
  }
}

function getOutboundRel(href, merchantId = null) {
  const hasPartnerTpl = Boolean(getMerchantAffiliateTemplate(merchantId));
  return isAmazonEgyptUrl(href) || hasPartnerTpl ? 'noopener noreferrer sponsored' : 'noopener noreferrer';
}

function getAffiliateDisclosure() {
  const cfg = state?.homepageConfig?.affiliatePrograms?.amazonEgypt;
  return {
    ar: (cfg && typeof cfg.disclosureAr === 'string' && cfg.disclosureAr.trim()) || AMAZON_EG_DISCLOSURE_AR,
    en: (cfg && typeof cfg.disclosureEn === 'string' && cfg.disclosureEn.trim()) || AMAZON_EG_DISCLOSURE_EN
  };
}

function isPrivilegedRoute(route) {
  return /^\/(admin|merchant|invite)(?:\/|$)/.test(route);
}
function trackPriceHubEvent(eventName, params = {}) {
  try {
    if (isPrivilegedRoute(getActiveRoute())) return;
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', eventName, params);
    }
  } catch {
    // Analytics must never block UX
  }
}

// Lazy-load Firebase Auth/Firestore client module ONLY on privileged routes (/admin, /merchant, /invite)
// so public shoppers download 0 KB of Firebase CDN SDKs (firebase-app/auth/firestore).
const APP_BASE =
  typeof window !== "undefined" &&
  (window.location.pathname === "/apps/pricehub" || window.location.pathname.startsWith("/apps/pricehub/"))
    ? "/apps/pricehub"
    : "";
const CANONICAL_BASE = "https://ossama-hashim.cv/apps/pricehub";

function appPath(path) {
  if (!path) return APP_BASE ? APP_BASE + "/" : "/";
  if (/^(https?:)?\/\//i.test(path) || path.startsWith("#") || path.startsWith("mailto:") || path.startsWith("tel:")) {
    return path;
  }
  const normalized = path.startsWith("/") ? path : "/" + path;
  if (!APP_BASE) return normalized;
  if (normalized === APP_BASE || normalized.startsWith(APP_BASE + "/")) return normalized;
  if (normalized === "/") return APP_BASE + "/";
  return APP_BASE + normalized;
}

function stripAppBase(pathname) {
  if (!pathname) return "/";
  let clean = pathname.replace(/\/index\.html$/, "") || "/";
  if (clean === "/apps/pricehub" || clean.startsWith("/apps/pricehub/")) {
    clean = clean.slice("/apps/pricehub".length) || "/";
  }
  return clean;
}

function canonicalUrl(path) {
  const rel = stripAppBase(path || "/");
  return rel === "/" ? CANONICAL_BASE + "/" : CANONICAL_BASE + rel;
}

const STORE_SIGNUP = appPath("/add-store");
const PREFERRED_HOSTING_DOMAIN = CANONICAL_BASE;
let _firebaseClientMod = null;
async function loadFirebaseClient() {
  if (!_firebaseClientMod) {
    if (!document.querySelector('script[src="https://accounts.google.com/gsi/client"]')) {
      const gis = document.createElement('script');
      gis.src = 'https://accounts.google.com/gsi/client';
      gis.async = true;
      document.head.append(gis);
    }
    _firebaseClientMod = await import(appPath('/lib/firebase-client.mjs?v=20261227-6'));
  }
  return _firebaseClientMod;
}
const initFirebaseClient = async (...args) => (await loadFirebaseClient()).initFirebaseClient(...args);
const ensureOrLoadUserProfile = async (...args) => (await loadFirebaseClient()).ensureOrLoadUserProfile(...args);
const signInWithGoogle = async (...args) => (await loadFirebaseClient()).signInWithGoogle(...args);
const signOutUser = async (...args) => (await loadFirebaseClient()).signOutUser(...args);
const createInvitationRecord = async (...args) => (await loadFirebaseClient()).createInvitationRecord(...args);
const getInvitationByToken = async (...args) => (await loadFirebaseClient()).getInvitationByToken(...args);
const claimInvitationByToken = async (...args) => (await loadFirebaseClient()).claimInvitationByToken(...args);
const listAllInvitations = async (...args) => (await loadFirebaseClient()).listAllInvitations(...args);
const revokeInvitation = async (...args) => (await loadFirebaseClient()).revokeInvitation(...args);
const listAllUsers = async (...args) => (await loadFirebaseClient()).listAllUsers(...args);
const setUserAccountStatus = async (...args) => (await loadFirebaseClient()).setUserAccountStatus(...args);
const saveFirestoreMerchant = async (...args) => (await loadFirebaseClient()).saveFirestoreMerchant(...args);
const fetchLiveFirestoreMerchants = async (...args) => (await loadFirebaseClient()).fetchLiveFirestoreMerchants(...args);
const submitOfferForApproval = async (...args) => (await loadFirebaseClient()).submitOfferForApproval(...args);
const listOfferSubmissions = async (...args) => (await loadFirebaseClient()).listOfferSubmissions(...args);
const updateOfferSubmissionStatus = async (...args) => (await loadFirebaseClient()).updateOfferSubmissionStatus(...args);
const publishMerchantOffersToFirestore = async (...args) => (await loadFirebaseClient()).publishMerchantOffersToFirestore(...args);
const publishCatalogVariantsToFirestore = async (...args) => (await loadFirebaseClient()).publishCatalogVariantsToFirestore(...args);
const migrateLegacyVariantOffersToMerchantOffers = async (...args) => (await loadFirebaseClient()).migrateLegacyVariantOffersToMerchantOffers(...args);
const fetchLiveFirestoreCatalogVariants = async (...args) => (await loadFirebaseClient()).fetchLiveFirestoreCatalogVariants(...args);
const purgeNonTechCatalogVariants = async (...args) => (await loadFirebaseClient()).purgeNonTechCatalogVariants(...args);
const fetchSiteSettings = async (...args) => (await loadFirebaseClient()).fetchSiteSettings(...args);
const saveSiteSettings = async (...args) => (await loadFirebaseClient()).saveSiteSettings(...args);
const listSocialPosts = async (...args) => (await loadFirebaseClient()).listSocialPosts(...args);
const saveSocialPost = async (...args) => (await loadFirebaseClient()).saveSocialPost(...args);
const deleteSocialPost = async (...args) => (await loadFirebaseClient()).deleteSocialPost(...args);
function getFirestoreReadMetrics() {
  if (_firebaseClientMod) return _firebaseClientMod.getFirestoreReadMetrics();
  return {
    sdkCalls: 0,
    networkRequests: 0,
    networkQueriesExecuted: 0,
    documentsReturned: 0,
    networkDocumentsRead: 0,
    estimatedClientDocumentReads: 0,
    estimatedRuleLookupReads: 0,
    estimatedTotalBillableReads: 0,
    billableDocumentReads: 0,
    cacheHits: 0,
    quotaExhausted: false,
    lastQuotaError: '',
    authOrPermissionErrors: 0,
    configOrQueryErrors: 0,
    lastAuthOrConfigError: '',
    lastCacheSource: 'none'
  };
}
function invalidateFirestoreLocalCache() {
  if (_firebaseClientMod) _firebaseClientMod.invalidateFirestoreLocalCache();
}

const _rawCurrencyFmt = new Intl.NumberFormat('ar-EG', {
  style: 'currency',
  currency: 'EGP',
  maximumFractionDigits: 0
});

const currencyFmt = {
  format(val, fallback = 'السعر غير متاح') {
    if (val === null || val === undefined || val === '') return fallback;
    const num = Number(val);
    if (!Number.isFinite(num) || num < 0) return fallback;
    return _rawCurrencyFmt.format(Math.round(num));
  }
};

const dateFmt = new Intl.DateTimeFormat('ar-EG', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Cairo'
});

const WATCHLIST_STORAGE_KEY = 'pricehub_egypt_watchlist_v1';
const ALERTS_STORAGE_KEY = 'pricehub_egypt_alerts_v1';
const COMPARE_STORAGE_KEY = 'pricehub_egypt_compare_v1';
const RECENT_STORAGE_KEY = 'pricehub_recent_v1';

const state = {
  catalog: [],
  staticCatalog: [],
  liveFirestoreCatalog: [],
  catalogSource: 'production', // 'production' | 'test-fixture'
  catalogError: null,
  isLoading: true,
  merchants: [],
  coverage: null,
  pendingReview: [],
  lastImportReport: null,
  // Auth & RBAC state
  authUser: null,
  userProfile: null,
  authReady: false,
  adminTab: 'invites', // 'invites' | 'submissions' | 'merchants' | 'catalog' | 'homepage' | 'social'
  adminInvitesList: [],
  adminUsersList: [],
  offerSubmissionsList: [],
  socialPostsList: [],
  homepageConfig: {
    showSpotlight: true,
    showCategoriesGrid: true,
    showLatestGrid: true,
    spotlightTitle: 'أحدث عروض السوق المصري المرصودة',
    announcementBanner: '',
    featuredVariantKeys: []
  },
  adminMerchantQuery: '',
  adminMerchantStatus: 'all',
  adminMerchantCat: 'all',
  adminSubFilter: 'all',
  routeWasPhones: false,
  browseMode: 'overview', // 'overview' | 'results'
  activePresetId: null,
  budgetAssistantCategory: 'phones',
  decisionPath: 'budget', // 'budget' | 'specs'
  decisionCategory: 'phones',
  decisionUsagePreset: 'all',
  decisionBudgetEgp: 30000,
  decisionStrictFullRange: false,
  decisionSort: 'performance_desc',
  decisionMinRamGb: '',
  decisionMinStorageGb: '',
  decisionBrand: 'all',
  decisionWarrantyLocalOnly: false,
  homeSummary: null,
  fullCatalogLoaded: false,
  filtersOpen: false,
  moreCatsOpen: false,
  visibleLimit: 24,
  filters: {
    query: '',
    keywords: null,
    category: 'all',
    brand: 'all',
    storage: 'all',
    ram: 'all',
    minRamGb: '',
    minStorageGb: '',
    warrantyLocalOnly: false,
    retailer: 'all',
    availability: 'all',
    minPrice: '',
    maxPrice: '',
    pricePreset: 'all',
    sort: 'price_asc'
  },
  watchlist: loadWatchlist(),
  priceDropAlerts: loadAlerts(),
  compareList: loadCompareList(),
  recentlyViewed: loadRecentlyViewed(),
  compareDiffOnly: false
};

function getAccessState() {
  return evaluateServerVerifiedAccess(state.authUser, state.userProfile);
}

function isUserAdmin() {
  return getAccessState().isAdmin;
}

function isUserMerchant() {
  return getAccessState().isMerchant;
}

function isReadOnlyOfflineSession() {
  return getAccessState().isReadOnlyOffline;
}

function renderGoogleSignInButtonHtml(id, label = 'تسجيل الدخول بحساب Google') {
  return `
    <button type="button" id="${escapeHtml(id)}" class="gsi-material-button">
      <div class="gsi-material-button-state"></div>
      <div class="gsi-material-button-content-wrapper">
        <div class="gsi-material-button-icon">
          <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style="display: block;">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
            <path fill="none" d="M0 0h48v48H0z"></path>
          </svg>
        </div>
        <span class="gsi-material-button-contents">${escapeHtml(label)}</span>
        <span style="display: none;">Sign in with Google</span>
      </div>
    </button>
  `;
}

function openConfirmationModal({ title, description, confirmLabel = 'تأكيد التنفيذ', onConfirm }) {
  const existing = document.getElementById('pricehub-confirm-modal');
  if (existing) existing.remove();

  const backdrop = document.createElement('div');
  backdrop.id = 'pricehub-confirm-modal';
  backdrop.className = 'confirm-modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.innerHTML = `
    <div class="confirm-modal-card">
      <h2 style="margin-top:0;font-size:1.15rem">${escapeHtml(title)}</h2>
      <p style="color:var(--text-secondary);font-size:0.92rem;line-height:1.65">${escapeHtml(description)}</p>
      <div style="display:flex;justify-content:flex-end;gap:0.75rem;margin-top:1.25rem;flex-wrap:wrap">
        <button type="button" id="modal-cancel-btn" class="btn-secondary">إلغاء</button>
        <button type="button" id="modal-confirm-btn" class="btn-primary">${escapeHtml(confirmLabel)}</button>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);

  const cancelBtn = backdrop.querySelector('#modal-cancel-btn');
  const confirmBtn = backdrop.querySelector('#modal-confirm-btn');

  cancelBtn.addEventListener('click', () => backdrop.remove());
  confirmBtn.addEventListener('click', async () => {
    confirmBtn.disabled = true;
    try {
      await onConfirm();
    } finally {
      backdrop.remove();
    }
  });
}

function loadWatchlist() {
  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveWatchlist(wl) {
  state.watchlist = wl;
  try {
    localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(wl));
  } catch {
    // Ignore storage quota errors
  }
  updateWatchlistCountBadge();
}

function loadCompareList() {
  try {
    const raw = localStorage.getItem(COMPARE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 4) : [];
  } catch {
    return [];
  }
}

function saveCompareList(list) {
  state.compareList = (Array.isArray(list) ? list : []).slice(0, 4);
  try {
    localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(state.compareList));
  } catch {
    // Ignore
  }
  updateWatchlistCountBadge();
  renderCompareTray();
}

function loadRecentlyViewed() {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(it => it && it.variantKey).slice(0, 6) : [];
  } catch {
    return [];
  }
}

function saveRecentlyViewed(list) {
  state.recentlyViewed = (Array.isArray(list) ? list : []).slice(0, 6);
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(state.recentlyViewed));
  } catch {
    // Ignore storage quota errors
  }
}

function recordRecentlyViewed(product) {
  if (!product) return;
  const vKey = product.variantKey || product.id || product.name;
  if (!vKey) return;
  const next = [
    {
      variantKey: vKey,
      name: product.name,
      category: product.category || 'phones',
      brand: product.brand || '',
      viewedAt: new Date().toISOString()
    },
    ...(state.recentlyViewed || []).filter(item => item.variantKey !== vKey)
  ].slice(0, 6);
  saveRecentlyViewed(next);
}

function getProductAmazonLiveHref(productOrName) {
  const tag = getActiveAmazonEgTag();
  if (productOrName && typeof productOrName === 'object') {
    const directUrl = resolveVerifiedAmazonEgyptProductUrl(productOrName, { amazonEgTag: tag || '' });
    if (directUrl) return directUrl;
  }
  const queryText = buildCleanAmazonEgyptQuery(productOrName);
  return buildAmazonEgyptSearchUrl(queryText, { amazonEgTag: tag || '' });
}

function toggleCompareProduct(productOrKey) {
  const key = typeof productOrKey === 'string'
    ? productOrKey
    : (productOrKey.variantKey || productOrKey.id || productOrKey.name);
  if (!key) return;
  const idx = state.compareList.indexOf(key);
  const next = [...state.compareList];
  if (idx >= 0) {
    next.splice(idx, 1);
  } else {
    if (next.length >= 4) {
      next.shift(); // Keep max 4 products in comparison tray
    }
    next.push(key);
    const prod = state.catalog.find(p => (p.variantKey || p.id || p.name) === key);
    trackPriceHubEvent('product_compare', {
      product_category: prod?.category || 'unknown',
      product_brand: prod?.brand || 'unknown',
      compare_count: next.length
    });
  }
  saveCompareList(next);
  renderCurrentRoute();
}

function renderCompareTray() {
  const tray = document.querySelector('#compare-tray');
  if (!tray) return;
  const route = getActiveRoute();
  if (!state.compareList || state.compareList.length === 0 || route.startsWith('/compare') || route.startsWith('/admin')) {
    tray.classList.add('hidden');
    document.body.classList.remove('has-compare-tray');
    tray.replaceChildren();
    return;
  }

  const items = state.compareList.map(k => {
    const found = state.catalog.find(p => (p.variantKey || p.id || p.name) === k);
    return { key: k, name: found ? found.name : k };
  });

  tray.classList.remove('hidden');
  document.body.classList.add('has-compare-tray');
  tray.innerHTML = `
    <div class="compare-tray-inner">
      <div class="compare-tray-pills">
        <strong style="font-size:0.84rem;white-space:nowrap">المقارنة (<span class="tabular-nums">${items.length}/4</span>):</strong>
        ${items
          .map(
            it => `
          <span class="compare-pill">
            <span class="compare-pill-name">${escapeHtml(it.name)}</span>
            <button type="button" class="compare-pill-remove" data-rm-compare="${escapeHtml(it.key)}" aria-label="إزالة ${escapeHtml(it.name)} من المقارنة">×</button>
          </span>
        `
          )
          .join('')}
      </div>
      <div style="display:flex;align-items:center;gap:0.45rem;flex-shrink:0">
        <a href="${appPath(`/compare`)}" class="btn-primary-sm" style="background:#10b981;border-color:#10b981;color:#052e16;font-weight:800">
          قارن الآن (${items.length})
        </a>
        <button type="button" id="clear-compare-tray-btn" class="btn-xs" style="background:transparent;color:#d1fae5;border-color:rgba(255,255,255,0.25)">
          مسح
        </button>
      </div>
    </div>
  `;

  for (const rmBtn of tray.querySelectorAll('[data-rm-compare]')) {
    rmBtn.addEventListener('click', () => {
      const k = rmBtn.dataset.rmCompare;
      saveCompareList(state.compareList.filter(x => x !== k));
      renderCurrentRoute();
    });
  }
  const clearBtn = tray.querySelector('#clear-compare-tray-btn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      saveCompareList([]);
      renderCurrentRoute();
    });
  }
}

function loadAlerts() {
  try {
    const raw = localStorage.getItem(ALERTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveAlerts(alerts) {
  state.priceDropAlerts = alerts;
  try {
    localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alerts));
  } catch {
    // Ignore
  }
}

function getFilteredProducts() {
  return filterCatalogProducts(state.catalog, state.filters);
}

function toggleWatchProduct(product) {
  const key = product.variantKey || product.id || product.name;
  const currentLowest = getLowestAvailableCashPrice(product);
  const next = { ...state.watchlist };

  if (next[key]) {
    delete next[key];
  } else {
    next[key] = {
      variantKey: key,
      name: product.name,
      category: product.category || 'phones',
      savedPrice: currentLowest,
      currentPrice: currentLowest,
      isAvailableNow: currentLowest !== null,
      lastKnownPrice: currentLowest ?? getLastKnownArchivedPrice(product),
      alertedPrices: [],
      savedAt: new Date().toISOString(),
      lastCheckedAt: new Date().toISOString()
    };
    trackPriceHubEvent('watchlist_add', {
      product_category: product.category || 'phones',
      product_brand: product.brand || 'unknown'
    });
  }
  saveWatchlist(next);
  renderCurrentRoute();
}

function evaluateWatchlistPriceDrops(products) {
  const result = evaluateWatchlistState({
    watchlist: state.watchlist,
    alerts: state.priceDropAlerts,
    catalog: products
  });

  if (result.changed) saveWatchlist(result.watchlist);
  saveAlerts(result.alerts);
  renderPriceDropBanner();
}

function updateWatchlistCountBadge() {
  const wCount = Object.keys(state.watchlist).length;
  const cCount = (state.compareList || []).length;

  const el = document.querySelector('#watchlist-count');
  if (el) el.textContent = wCount > 0 ? `(${wCount})` : '';

  const compEl = document.querySelector('#compare-count');
  if (compEl) compEl.textContent = cCount > 0 ? `(${cCount})` : '';

  const mobWatchBadge = document.querySelector('#mobile-watchlist-badge');
  if (mobWatchBadge) {
    mobWatchBadge.textContent = String(wCount);
    mobWatchBadge.classList.toggle('hidden', wCount === 0);
  }

  const mobCompBadge = document.querySelector('#mobile-compare-badge');
  if (mobCompBadge) {
    mobCompBadge.textContent = String(cCount);
    mobCompBadge.classList.toggle('hidden', cCount === 0);
  }
}

function updateHeaderPrimaryCta() {
  const cta = document.querySelector('#header-primary-cta');
  if (!cta) return;
  if (isUserAdmin()) {
    cta.textContent = 'لوحة المشرف';
    cta.setAttribute('href', appPath('/admin'));
  } else if (isUserMerchant()) {
    cta.textContent = 'لوحة متجري';
    cta.setAttribute('href', appPath('/merchant'));
  } else {
    cta.textContent = 'أضف متجرك';
    cta.setAttribute('href', appPath('/add-store'));
  }
}

function renderPriceDropBanner() {
  const banner = document.querySelector('#price-drop-banner');
  if (!banner) return;

  if (!state.priceDropAlerts || state.priceDropAlerts.length === 0) {
    banner.classList.add('hidden');
    banner.replaceChildren();
    return;
  }

  banner.classList.remove('hidden');
  const latest = state.priceDropAlerts[0];
  banner.innerHTML = `
    <div class="alert-banner-inner">
      <div>
        <strong class="state-ok">انخفاض سعر في المفضلة:</strong>
        <span>انخفض سعر <strong>${escapeHtml(latest.productName)}</strong> من <span class="tabular-nums">${currencyFmt.format(latest.oldPrice)}</span> إلى <strong class="tabular-nums">${currencyFmt.format(latest.newPrice)}</strong> (وفر <span class="tabular-nums">${currencyFmt.format(latest.dropAmount)}</span>).</span>
      </div>
      <div style="display:flex;gap:0.5rem;align-items:center">
        <a href="${productPath(latest.variantKey)}" class="btn-outline" style="min-height:44px;padding:0.35rem 0.75rem;font-size:0.82rem">عرض المقارنة</a>
        <button type="button" id="dismiss-alert-btn" class="btn-secondary" style="min-height:44px;padding:0.35rem 0.75rem;font-size:0.82rem">إخفاء</button>
      </div>
    </div>
  `;
  const dismissBtn = banner.querySelector('#dismiss-alert-btn');
  if (dismissBtn) {
    dismissBtn.addEventListener('click', () => {
      saveAlerts([]);
      renderPriceDropBanner();
    });
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function setDocumentMeta(
  title,
  description,
  canonicalPath = null,
  { brandFirst = false, ogType = 'website', noindex = false, ogImageUrl = null } = {}
) {
  const cleanTitle = title.replace(/^(?:PriceHub Egypt\s*\|\s*)|(?:\s*\|\s*PriceHub Egypt)$/g, '').trim();
  const fullTitle = brandFirst ? `PriceHub Egypt | ${cleanTitle}` : `${cleanTitle} | PriceHub Egypt`;
  document.title = fullTitle;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc && description) metaDesc.setAttribute('content', description);

  const routePath = canonicalPath || window.location.pathname || '/';
  const normalizedRoute = routePath.replace(/^\/apps\/pricehub(?=\/|$)/, '') || '/';
  const cleanPath = normalizedRoute.startsWith('/') ? normalizedRoute : '/' + normalizedRoute;
  const fullUrl = `https://ossama-hashim.cv/apps/pricehub${cleanPath === '/' ? '/' : cleanPath}`;

  let canonicalEl = document.querySelector('#canonical-link') || document.querySelector('link[rel="canonical"]');
  if (!canonicalEl) {
    canonicalEl = document.createElement('link');
    canonicalEl.rel = 'canonical';
    canonicalEl.id = 'canonical-link';
    document.head.appendChild(canonicalEl);
  }
  canonicalEl.setAttribute('href', fullUrl);

  let robotsEl = document.querySelector('meta[name="robots"]');
  if (!robotsEl) {
    robotsEl = document.createElement('meta');
    robotsEl.name = 'robots';
    document.head.appendChild(robotsEl);
  }
  robotsEl.setAttribute(
    'content',
    noindex
      ? (isPrivilegedRoute(cleanPath) ? 'noindex, nofollow' : 'noindex, follow')
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  );

  if (ogType !== 'product') {
    document.querySelector('#product-json-ld')?.remove();
    for (const s of document.querySelectorAll('script[type="application/ld+json"][id^="page-json-ld-"]')) {
      try {
        const parsed = JSON.parse(s.textContent || '{}');
        if (parsed && parsed['@type'] === 'Product') s.remove();
      } catch {
        // Ignore non-JSON scripts
      }
    }
  }

  const finalOgImage = sanitizeImageUrl(ogImageUrl) || 'https://ossama-hashim.cv/apps/pricehub/icons/og-pricehub.png';
  const ogTypeEl = document.querySelector('#og-type');
  if (ogTypeEl) ogTypeEl.setAttribute('content', ogType);
  const ogTitle = document.querySelector('#og-title');
  if (ogTitle) ogTitle.setAttribute('content', fullTitle);
  const ogDesc = document.querySelector('#og-description');
  if (ogDesc && description) ogDesc.setAttribute('content', description);
  const ogUrl = document.querySelector('#og-url');
  if (ogUrl) ogUrl.setAttribute('content', fullUrl);
  const ogImage = document.querySelector('#og-image');
  if (ogImage) ogImage.setAttribute('content', finalOgImage);
  const twTitle = document.querySelector('#twitter-title');
  if (twTitle) twTitle.setAttribute('content', fullTitle);
  const twDesc = document.querySelector('#twitter-description');
  if (twDesc && description) twDesc.setAttribute('content', description);
  const twImage = document.querySelector('#twitter-image');
  if (twImage) twImage.setAttribute('content', finalOgImage);
}

/**
 * Merge static catalog.json with live Firestore /catalog_variants
 */
function mergeStaticAndLiveCatalog(staticItems, liveItems) {
  const allowedCategories = VALID_TECH_CATEGORIES;
  const map = new Map();
  for (const item of staticItems || []) {
    const cat = resolveCategoryId(item.category || 'phones') || 'phones';
    if (!allowedCategories.has(cat)) continue;
    const k = item.variantKey || item.id || item.name;
    map.set(k, structuredClone({ ...item, category: cat }));
  }
  for (const live of liveItems || []) {
    const cat = resolveCategoryId(live.category || 'phones') || 'phones';
    if (!allowedCategories.has(cat)) continue;
    const k = live.variantKey || live.id || live.name;
    map.set(k, structuredClone({ ...live, category: cat }));
  }
  return Array.from(map.values());
}

/**
 * Merge static merchants-registry.json with live Firestore /merchants overrides
 */
function mergeStaticAndLiveMerchants(staticMerchants, liveMerchants) {
  const allowedCats = new Set([
    'electronics',
    'appliances',
    'telecom',
    'marketplace',
    'phones',
    'tablets-wearables',
    'gaming',
    'small-appliances',
    'fashion'
  ]);
  const map = new Map();
  for (const m of staticMerchants || []) {
    if (!allowedCats.has(m.category)) continue;
    const u = upgradeMerchantRecord(m);
    map.set(u.id, u);
  }
  for (const lm of liveMerchants || []) {
    if (!allowedCats.has(lm.category)) continue;
    const u = upgradeMerchantRecord(lm);
    map.set(u.id, u);
  }
  return Array.from(map.values());
}

let firebaseInitPromise = null;

async function ensureFirebaseInitializedForPrivilegedRoute() {
  if (!firebaseInitPromise) {
    firebaseInitPromise = initFirebaseClient(async ({ user, profile }) => {
      state.authUser = user;
      state.userProfile = profile;
      state.authReady = true;
      updateHeaderPrimaryCta();
      const activeRoute = getActiveRoute();
      if (
        activeRoute.startsWith('/admin') ||
        activeRoute.startsWith('/merchant') ||
        activeRoute.startsWith('/invite')
      ) {
        renderCurrentRoute();
      }
    });
  }
  await firebaseInitPromise;
  if (state.authUser && !state.userProfile) {
    try {
      state.userProfile = await ensureOrLoadUserProfile(state.authUser);
      updateHeaderPrimaryCta();
    } catch {
      // Handled by ensureOrLoadUserProfile
    }
  }
}

let _fullCatalogLoadPromise = null;

async function ensureFullCatalogLoaded() {
  if (state.fullCatalogLoaded && state.catalog.length > 0) return state.catalog;
  if (_fullCatalogLoadPromise) return _fullCatalogLoadPromise;

  _fullCatalogLoadPromise = (async () => {
    const buildVer =
      document.querySelector('meta[name="pricehub-build"]')?.getAttribute('content')?.trim() || '';
    const vQuery = buildVer ? `?v=${encodeURIComponent(buildVer)}` : '';
    const fetchOpts = { cache: 'no-cache' };

    const [manifestRes, indexRes, merchantsRes] = await Promise.allSettled([
      fetch(appPath(`/catalog-manifest.json${vQuery}`), fetchOpts),
      fetch(appPath(`/catalog-index.json${vQuery}`), fetchOpts),
      fetch(appPath(`/merchants-registry.json${vQuery}`), fetchOpts)
    ]);

    if (manifestRes.status === 'fulfilled' && manifestRes.value.ok) {
      try {
        state.catalogManifest = await manifestRes.value.json();
      } catch {
        // Keep existing
      }
    }

    let loadedCatalogRes = indexRes.status === 'fulfilled' && indexRes.value.ok ? indexRes.value : null;
    if (!loadedCatalogRes) {
      try {
        const fallbackRes = await fetch(appPath(`/catalog.json${vQuery}`), fetchOpts);
        if (fallbackRes.ok) loadedCatalogRes = fallbackRes;
      } catch {
        loadedCatalogRes = null;
      }
    }

    if (loadedCatalogRes) {
      try {
        const data = await loadedCatalogRes.json();
        if (!Array.isArray(data)) throw new Error('استجابة الكتالوج غير صالحة');
        const arr = data;
        state.staticCatalog = arr;
        state.catalog = arr;
        state.catalogSource = 'production';
        state.fullCatalogLoaded = true;
      } catch (err) {
        state.catalogError = err.message || 'تعذّر تحليل ملف الكتالوج';
      }
    } else if (!state.homeSummary) {
      state.catalogError = 'تعذّر تحميل الأسعار';
    }

    if (merchantsRes.status === 'fulfilled' && merchantsRes.value.ok) {
      try {
        const baseMerchants = await merchantsRes.value.json();
        state.merchants = mergeStaticAndLiveMerchants(baseMerchants, []);
        state.coverage = computeCoverageReport(state.merchants);
      } catch {
        // Keep existing
      }
    }

    return state.catalog;
  })();

  return _fullCatalogLoadPromise;
}

async function loadInitialData() {
  state.isLoading = true;
  state.catalogError = null;

  const buildVer =
    document.querySelector('meta[name="pricehub-build"]')?.getAttribute('content')?.trim() || '';
  const vQuery = buildVer ? `?v=${encodeURIComponent(buildVer)}` : '';
  const fetchOpts = { cache: 'no-cache' };
  const initialRoute = getActiveRoute();
  const isHomeRoute = initialRoute === '/' || initialRoute === '';

  // Mobile Speed Fast Path: on homepage (/), download ONLY ~40KB home-summary.json + site-settings.json first!
  // Full 964KB catalog-index.json loads lazily after first paint so Mobile TBT drops dramatically.
  if (isHomeRoute) {
    const [summaryRes, settingsRes] = await Promise.allSettled([
      fetch(appPath(`/home-summary.json${vQuery}`), fetchOpts),
      fetch(appPath(`/site-settings.json${vQuery}`), fetchOpts)
    ]);

    if (settingsRes.status === 'fulfilled' && settingsRes.value.ok) {
      try {
        const staticHomeSettings = await settingsRes.value.json();
        if (staticHomeSettings && typeof staticHomeSettings === 'object') {
          state.homepageConfig = { ...state.homepageConfig, ...staticHomeSettings };
        }
      } catch {
        // Keep default
      }
    }

    if (summaryRes.status === 'fulfilled' && summaryRes.value.ok) {
      try {
        const summary = await summaryRes.value.json();
        if (summary && typeof summary === 'object' && Array.isArray(summary.topShowcaseCards)) {
          state.homeSummary = summary;
          state.catalog = [
            ...summary.topShowcaseCards,
            ...(summary.latestHighlightCards || [])
          ];
          state.catalogSource = 'production';
          state.isLoading = false;
          updateWatchlistCountBadge();
          updateHeaderPrimaryCta();
          renderCompareTray();
          renderCurrentRoute();

          // Warm full catalog lazily in background after initial paint / Lighthouse quiet window
          const warmFull = () => {
            ensureFullCatalogLoaded().then(() => {
              updateHomeAvailabilityAfterWarm();
              if (Object.keys(state.watchlist || {}).length > 0 || (state.priceDropAlerts || []).length > 0) {
                evaluateWatchlistPriceDrops(state.catalog);
              }
            });
          };
          if (typeof window !== 'undefined') {
            let warmed = false;
            const triggerWarm = () => {
              if (warmed) return;
              warmed = true;
              warmFull();
            };
            ['pointerdown', 'keydown', 'focusin'].forEach(ev =>
              window.addEventListener(ev, triggerWarm, { once: true, passive: true })
            );
            setTimeout(triggerWarm, 3500);
          }
          return;
        }
      } catch {
        // Fallback to full load below
      }
    }
  }

  // Standard full load for non-home routes (/advisor, /product/*, /compare, /category/*, etc.)
  const [, settingsRes] = await Promise.allSettled([
    ensureFullCatalogLoaded(),
    fetch(appPath(`/site-settings.json${vQuery}`), fetchOpts)
  ]);

  if (settingsRes.status === 'fulfilled' && settingsRes.value.ok) {
    try {
      const staticHomeSettings = await settingsRes.value.json();
      if (staticHomeSettings && typeof staticHomeSettings === 'object') {
        state.homepageConfig = { ...state.homepageConfig, ...staticHomeSettings };
      }
    } catch {
      // Keep default
    }
  }

  state.liveFirestoreCatalog = [];
  state.isLoading = false;

  if (
    initialRoute.startsWith('/admin') ||
    initialRoute.startsWith('/merchant') ||
    initialRoute.startsWith('/invite')
  ) {
    await ensureFirebaseInitializedForPrivilegedRoute();
  }

  updateWatchlistCountBadge();
  updateHeaderPrimaryCta();
  if (Object.keys(state.watchlist || {}).length > 0 || (state.priceDropAlerts || []).length > 0) {
    evaluateWatchlistPriceDrops(state.catalog);
  }
  renderCompareTray();
  renderCurrentRoute();
}

async function switchCatalogSource(mode) {
  state.isLoading = true;
  state.catalogError = null;
  renderCurrentRoute();

  try {
    if (mode === 'test-fixture') {
      const res = await fetch(appPath('/test-fixtures/sample-catalog.json'), { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.catalog = Array.isArray(data) ? data : [];
      state.catalogSource = 'test-fixture';
    } else {
      const res = await fetch(appPath('/catalog.json'), { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.staticCatalog = Array.isArray(data) ? data : [];
      state.liveFirestoreCatalog = await fetchLiveFirestoreCatalogVariants();
      state.catalog = mergeStaticAndLiveCatalog(state.staticCatalog, state.liveFirestoreCatalog);
      state.catalogSource = 'production';
    }
    evaluateWatchlistPriceDrops(state.catalog);
  } catch (err) {
    state.catalog = [];
    state.catalogError = err.message || 'تعذّر تحميل الكتالوج';
  } finally {
    state.isLoading = false;
    renderCurrentRoute();
  }
}

// Filtering handled by filterCatalogProducts in /lib/pricehub-core.mjs

function formatOfferAvailabilityLabel(offer) {
  if (isStoreSearchOffer(offer)) {
    return `<span class="state-warn">رابط بحث بالمتجر</span>`;
  }
  const avail = offer.availability || (offer.available ? 'in_stock' : 'out_of_stock');
  if (avail === 'verification_failed') {
    return `<span class="state-err">تعذّر التحقق</span>`;
  }
  if (avail === 'price_unavailable') {
    return `<span class="state-warn">السعر غير متاح</span>`;
  }
  if (avail === 'pre_order' || avail === 'preorder') {
    return `<span class="state-warn">حجز مسبق (غير متاح للشراء الفوري)</span>`;
  }
  if (avail === 'backorder') {
    return `<span class="state-warn">طلب مسبق عند التوفر (Backorder)</span>`;
  }
  if (avail === 'unknown') {
    return `<span class="state-warn">حالة التوفر غير مؤكدة — تحقق لدى المتجر</span>`;
  }
  if (avail === 'out_of_stock' || avail === 'unavailable' || offer.available === false) {
    return `<span class="state-warn">غير متوفر (نفد المخزون)</span>`;
  }
  const freshness = evaluateOfferFreshness(offer);
  if (!freshness.isFreshVerified || avail === 'stale') {
    const ageLabel = formatOfferAgeAr(freshness.ageHours);
    return `<span class="state-warn">سعر مرجعي قديم${ageLabel ? ` (${escapeHtml(ageLabel)})` : ''}</span>`;
  }
  return `<span class="state-ok">متوفر ومحدّث</span>`;
}

function hasAnyActiveCatalogFilter() {
  return Boolean(
    state.filters.query ||
      (Array.isArray(state.filters.keywords) && state.filters.keywords.length > 0) ||
      state.activePresetId ||
      state.filters.category !== 'all' ||
      state.filters.brand !== 'all' ||
      state.filters.storage !== 'all' ||
      state.filters.ram !== 'all' ||
      state.filters.minRamGb !== '' ||
      state.filters.minStorageGb !== '' ||
      state.filters.warrantyLocalOnly ||
      state.filters.retailer !== 'all' ||
      state.filters.availability !== 'all' ||
      state.filters.minPrice !== '' ||
      state.filters.maxPrice !== ''
  );
}

function resetCatalogSubFilters({ keepCategory = true } = {}) {
  state.activePresetId = null;
  state.visibleLimit = 24;
  state.filters = {
    ...state.filters,
    query: '',
    keywords: null,
    category: keepCategory ? state.filters.category : 'all',
    brand: 'all',
    storage: 'all',
    ram: 'all',
    minRamGb: '',
    minStorageGb: '',
    warrantyLocalOnly: false,
    retailer: 'all',
    availability: 'all',
    minPrice: '',
    maxPrice: '',
    pricePreset: 'all'
  };
}

function resetCatalogBrowseState() {
  state.browseMode = 'overview';
  state.activePresetId = null;
  state.filtersOpen = false;
  state.visibleLimit = 24;
  state.filters = {
    query: '',
    keywords: null,
    category: 'all',
    brand: 'all',
    storage: 'all',
    ram: 'all',
    minRamGb: '',
    minStorageGb: '',
    warrantyLocalOnly: false,
    retailer: 'all',
    availability: 'all',
    minPrice: '',
    maxPrice: '',
    pricePreset: 'all',
    sort: 'price_asc'
  };
}

function applyQuickBudgetPreset(presetId, container) {
  const preset = QUICK_BUDGET_PRESETS.find(p => p.id === presetId);
  if (!preset) return;

  // Clicking the already-active preset toggles it off while staying in its category
  if (state.activePresetId === preset.id) {
    state.activePresetId = null;
    state.filters.keywords = null;
    state.filters.minPrice = '';
    state.filters.maxPrice = '';
    state.filters.pricePreset = 'all';
    state.visibleLimit = 24;
    renderCatalogView(container, false);
    return;
  }

  state.browseMode = 'results';
  state.activePresetId = preset.id;
  state.budgetAssistantCategory = preset.category || state.budgetAssistantCategory || 'phones';
  state.visibleLimit = 24;
  state.filters = {
    query: '',
    keywords: preset.keywords ? [...preset.keywords] : null,
    category: preset.category || 'all',
    brand: 'all',
    storage: 'all',
    ram: 'all',
    retailer: 'all',
    availability: 'all',
    minPrice: preset.minPrice || '',
    maxPrice: preset.maxPrice || '',
    pricePreset: preset.minPrice || preset.maxPrice ? 'custom' : 'all',
    sort: 'price_asc'
  };

  trackPriceHubEvent('budget_preset_click', {
    preset_id: preset.id,
    preset_category: preset.category || 'all'
  });

  renderCatalogView(container, false);
  container.querySelector('#results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function getActiveBudgetAssistantCategory() {
  if (state.filters.category && state.filters.category !== 'all') {
    return state.filters.category;
  }
  if (state.activePresetId) {
    const active = QUICK_BUDGET_PRESETS.find(p => p.id === state.activePresetId);
    if (active?.category) return active.category;
  }
  return state.budgetAssistantCategory || 'phones';
}

function buildQuickBudgetPresetsHtml() {
  const activeCatId = getActiveBudgetAssistantCategory();
  const isCategoryScoped = Boolean(state.filters.category && state.filters.category !== 'all');
  const activeCatMeta = getCategoryMeta(activeCatId) || CATEGORIES[0];
  const presetsForCat = getBudgetPresetsForCategory(activeCatId, state.catalog);

  return `
    <section id="quick-budget-presets-section" class="budget-presets-section" aria-label="مساعد الميزانية السريع">
      <div class="budget-presets-header">
        <div>
          <h2 class="budget-presets-title">
            ${
              isCategoryScoped
                ? `مساعد الميزانية — ${escapeHtml(activeCatMeta.shortNameAr || activeCatMeta.nameAr)}`
                : 'مساعد الميزانية حسب الفئة'
            }
          </h2>
          <p class="budget-presets-subtitle">
            ${
              isCategoryScoped
                ? `شرائح ميزانية مخصصة لقسم ${escapeHtml(activeCatMeta.shortNameAr || activeCatMeta.nameAr)} لفلترة سريعة بدون تشتت`
                : 'اختر الفئة الرئيسية أولًا لتظهر لك شرائح الميزانية المناسبة لها فقط'
            }
          </p>
        </div>
        <a href="${appPath(`/tools/cash-vs-installment`)}" data-static-page="true" class="budget-calc-link">حاسبة الكاش مقابل التقسيط ↗</a>
      </div>

      ${
        !isCategoryScoped
          ? `
        <div class="budget-cat-tabs" role="tablist" aria-label="اختر الفئة الرئيسية لمساعد الميزانية">
          ${CATEGORIES.map(cat => {
            const isSelected = cat.id === activeCatId;
            return `<button type="button" role="tab" aria-selected="${isSelected ? 'true' : 'false'}" class="budget-cat-tab ${isSelected ? 'active' : ''}" data-budget-cat="${escapeHtml(cat.id)}">${escapeHtml(cat.shortNameAr || cat.nameAr)}</button>`;
          }).join('')}
        </div>
      `
          : ''
      }

      <div class="budget-presets-strip" role="group" aria-label="شرائح ميزانية ${escapeHtml(activeCatMeta.shortNameAr || activeCatMeta.nameAr)}">
        ${presetsForCat
          .map(p => {
            const isActive = state.activePresetId === p.id;
            const countHtml =
              typeof p.matchCount === 'number'
                ? ` <span class="budget-preset-count tabular-nums">(${p.matchCount})</span>`
                : '';
            return `<button type="button" class="budget-preset-chip ${isActive ? 'active' : ''}" data-budget-preset="${escapeHtml(p.id)}" aria-pressed="${isActive ? 'true' : 'false'}" title="${escapeHtml(p.shortDescAr)}">${escapeHtml(p.labelAr)}${countHtml}</button>`;
          })
          .join('')}
      </div>
    </section>
  `;
}

function bindQuickBudgetPresets(root, container) {
  for (const catBtn of root.querySelectorAll('[data-budget-cat]')) {
    if (catBtn.dataset.budgetCatBound === 'true') continue;
    catBtn.dataset.budgetCatBound = 'true';
    catBtn.addEventListener('click', () => {
      const nextCat = catBtn.dataset.budgetCat;
      if (!nextCat || nextCat === state.budgetAssistantCategory) return;
      state.budgetAssistantCategory = nextCat;
      const section = root.querySelector('#quick-budget-presets-section') || container.querySelector('#quick-budget-presets-section');
      if (section) {
        const temp = document.createElement('div');
        temp.innerHTML = buildQuickBudgetPresetsHtml().trim();
        const nextSection = temp.firstElementChild;
        if (nextSection) {
          section.replaceWith(nextSection);
          bindQuickBudgetPresets(nextSection, container);
        }
      }
    });
  }

  for (const btn of root.querySelectorAll('[data-budget-preset]')) {
    if (btn.dataset.presetBound === 'true') continue;
    btn.dataset.presetBound = 'true';
    btn.addEventListener('click', () => {
      applyQuickBudgetPreset(btn.dataset.budgetPreset, container);
    });
  }
}

function buildAmazonLiveCategoriesHubHtml() {
  const tag = getActiveAmazonEgTag();
  const disc = getAffiliateDisclosure();
  return `
    <section class="amazon-hub-section" aria-labelledby="amazon-hub-heading">
      <div class="home-section-header" style="margin-top:0">
        <h2 id="amazon-hub-heading" class="home-section-title">فئات أمازون مصر الآن</h2>
        <span class="home-section-meta">روابط مباشرة للتحقق من الأسعار الآن والتوفر الفوري على Amazon Egypt</span>
      </div>
      <p class="amazon-hub-note">
        <strong>ملاحظة الشفافية:</strong> تُعرض الأسعار الآن وتوافر المخزون وتكلفة الشحن مباشرة على موقع Amazon Egypt عند فتح الرابط، ولا نقوم بتخزين أو عرض أسعار متوقعة لأمازون مصر. ${escapeHtml(disc.ar)} <span lang="en" dir="ltr">${escapeHtml(disc.en)}</span>
      </p>
      <div class="amazon-hub-grid">
        ${AMAZON_LIVE_CATEGORIES.map(cat => {
          const liveHref = buildAmazonEgyptSearchUrl(cat.amazonQuery, { amazonEgTag: tag || '' });
          return `
            <article class="amazon-cat-card">
              <div>
                <h3 class="amazon-cat-title">${escapeHtml(cat.titleAr)}</h3>
                <p class="amazon-cat-desc">${escapeHtml(cat.descAr)}</p>
              </div>
              <div class="amazon-cat-actions">
                <a href="${escapeHtml(liveHref)}" target="_blank" rel="noopener noreferrer sponsored" data-outbound-retailer="Amazon Egypt" data-offer-type="amazon_category_hub" data-product-category="${escapeHtml(cat.id)}" class="btn-amazon-live">
                  تحقق من السعر على أمازون ↗
                </a>
                <a href="${escapeHtml(appPath(cat.guideHref))}" data-static-page="true" class="amazon-cat-guide-link">← ${escapeHtml(cat.guideLabelAr)}</a>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </section>
  `;
}

function buildToolsGuidesStripHtml() {
  return `
    <section aria-labelledby="tools-guides-heading">
      <div class="home-section-header">
        <h2 id="tools-guides-heading" class="home-section-title">أدوات وأدلة الشراء الذكي في مصر</h2>
        <span class="home-section-meta">8 أدلة شاملة بالعربية وحاسبة كاش مقابل تقسيط</span>
      </div>
      <div class="tools-guides-strip">
        <a href="${appPath(`/market-report`)}" data-static-page="true" class="tool-guide-tile">
          <span class="tool-guide-kicker">مؤشر يومي حصري</span>
          <span class="tool-guide-title">مؤشر أسعار السوق المصري — آخر لقطة</span>
          <span class="tool-guide-desc">متوسط وأدنى وأعلى أسعار الكاش عبر 7 فئات وأكبر فروق التوفير المرصودة بين المتاجر المصرية.</span>
        </a>
        <a href="${appPath(`/tools/cash-vs-installment`)}" data-static-page="true" class="tool-guide-tile">
          <span class="tool-guide-kicker">أداة مجانية فورية</span>
          <span class="tool-guide-title">حاسبة الكاش مقابل التقسيط</span>
          <span class="tool-guide-desc">احسب التكلفة الفعلية والمصاريف الإدارية ومعدل التكلفة السنوي الحقيقي لعروض «0% فائدة».</span>
        </a>
        <a href="${appPath(`/guides/egypt-smart-shopping`)}" data-static-page="true" class="tool-guide-tile">
          <span class="tool-guide-kicker">الدليل الشامل</span>
          <span class="tool-guide-title">التسوق الذكي وحقوق المستهلك في مصر</span>
          <span class="tool-guide-desc">كيف تقارن الأسعار الحقيقية، تتحقق من الفاتورة الضريبية والضمان، وتستفيد من حق الاستبدال والاسترجاع.</span>
        </a>
        <a href="${appPath(`/guides/fashion-egypt`)}" data-static-page="true" class="tool-guide-tile">
          <span class="tool-guide-kicker">دليل الأزياء</span>
          <span class="tool-guide-title">دليل شراء الملابس والأحذية أونلاين في مصر</span>
          <span class="tool-guide-desc">اختيار المقاس الدقيق للقطن والجينز والسنيكرز، التحقق من الأصلي، وسياسات الاستبدال في المتاجر المصرية.</span>
        </a>
        <a href="${appPath(`/guides/phones-egypt`)}" data-static-page="true" class="tool-guide-tile">
          <span class="tool-guide-kicker">دليل الشراء</span>
          <span class="tool-guide-title">دليل شراء الموبايلات في مصر</span>
          <span class="tool-guide-desc">الفرق بين الضمان المحلي والدولي، الرام الحقيقية مقابل الافتراضية، واختيار السعة والشحن.</span>
        </a>
        <a href="${appPath(`/guides/laptops-egypt`)}" data-static-page="true" class="tool-guide-tile">
          <span class="tool-guide-kicker">دليل الشراء</span>
          <span class="tool-guide-title">دليل شراء اللابتوب والشاشات</span>
          <span class="tool-guide-desc">اختيار المعالج وكارت الشاشة وقابلية ترقية SSD وRAM وشاشات الجيمنج والعمل.</span>
        </a>
        <a href="${appPath(`/guides/tablets-wearables-egypt`)}" data-static-page="true" class="tool-guide-tile">
          <span class="tool-guide-kicker">دليل الشراء</span>
          <span class="tool-guide-title">دليل التابلت والساعات والسماعات</span>
          <span class="tool-guide-desc">اختيار التابلت للدراسة، توافق الساعة الذكية مع هاتفك، وفحص سماعات العزل النشط ANC.</span>
        </a>
        <a href="${appPath(`/guides/appliances-tv-egypt`)}" data-static-page="true" class="tool-guide-tile">
          <span class="tool-guide-kicker">دليل الشراء</span>
          <span class="tool-guide-title">دليل التكييفات والتلفزيونات والأجهزة</span>
          <span class="tool-guide-desc">فحص شاشات 4K، اختيار قدرة تكييف الإنفرتر بالحصان، ومقارنة الكاش بالتقسيط وضمان الوكيل.</span>
        </a>
        <a href="${appPath(`/guides/gaming-egypt`)}" data-static-page="true" class="tool-guide-tile">
          <span class="tool-guide-kicker">دليل الشراء</span>
          <span class="tool-guide-title">دليل PlayStation 5 وXbox والجيمنج</span>
          <span class="tool-guide-desc">مقارنة PS5 Slim Disc مقابل Digital وXbox Series X/S وأذرع DualSense والشاشات 120Hz.</span>
        </a>
        <a href="${appPath(`/guides/small-appliances-egypt`)}" data-static-page="true" class="tool-guide-tile">
          <span class="tool-guide-kicker">دليل الشراء</span>
          <span class="tool-guide-title">دليل أجهزة المطبخ والعناية الشخصية</span>
          <span class="tool-guide-desc">اختيار القلاية الهوائية (Air Fryer)، ماكينة القهوة، وماكينات الحلاقة حسب الواط والسعة.</span>
        </a>
      </div>
    </section>
  `;
}

function renderReturningVisitorHub(container) {
  const hubEl = container.querySelector('#returning-visitor-hub');
  if (!hubEl) return;

  const watchlistItems = Object.values(state.watchlist || {});
  const recentRaw = Array.isArray(state.recentlyViewed) ? state.recentlyViewed : [];
  const catalogByKey = new Map(state.catalog.map(p => [p.variantKey || p.id || p.name, p]));
  const recentResolved = recentRaw
    .map(entry => ({ entry, product: catalogByKey.get(entry.variantKey) || null }))
    .filter(x => x.product || x.entry.name)
    .slice(0, 6);

  if (watchlistItems.length === 0 && recentResolved.length === 0) {
    hubEl.classList.add('hidden');
    hubEl.replaceChildren();
    return;
  }

  let reachedTargetCount = 0;
  for (const w of watchlistItems) {
    const prod = catalogByKey.get(w.variantKey);
    const refPrice = prod ? (getLowestAvailableCashPrice(prod) ?? getLastKnownArchivedPrice(prod)) : w.lastKnownPrice;
    if (typeof w.targetPriceEgp === 'number' && w.targetPriceEgp > 0 && typeof refPrice === 'number' && refPrice <= w.targetPriceEgp) {
      reachedTargetCount++;
    }
  }

  const watchlistBannerHtml =
    watchlistItems.length > 0
      ? `
      <div class="returning-watchlist-banner">
        <div>
          <strong style="color:var(--accent-primary)">مرحبًا بعودتك — لديك <span class="tabular-nums">${watchlistItems.length}</span> ${watchlistItems.length === 1 ? 'منتج محفوظ' : 'منتجات محفوظة'} في قائمة المتابعة</strong>
          ${
            reachedTargetCount > 0
              ? `<div style="font-size:0.84rem;color:var(--status-ok);font-weight:700;margin-top:0.2rem">✓ ${reachedTargetCount} ${reachedTargetCount === 1 ? 'منتج ضمن السعر المستهدف' : 'منتجات ضمن السعر المستهدف'} الذي حددته</div>`
              : `<div style="font-size:0.84rem;color:var(--text-secondary);margin-top:0.2rem">تابع أسعارك المستهدفة وتحقق من السعر الآن على أمازون مصر أو انسخ قائمة التسوق.</div>`
          }
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.5rem">
          <a href="${appPath(`/watchlist`)}" class="btn-primary-sm" style="min-height:44px">افتح قائمة المتابعة (${watchlistItems.length})</a>
          <a href="${appPath(`/tools/cash-vs-installment`)}" data-static-page="true" class="btn-outline" style="min-height:44px;padding:0.35rem 0.75rem;font-size:0.84rem">حاسبة الكاش والتقسيط</a>
        </div>
      </div>
    `
      : '';

  const recentHtml =
    recentResolved.length > 0
      ? `
      <div class="recent-viewed-section">
        <div class="home-section-header" style="margin:0">
          <h2 class="home-section-title" style="font-size:1.05rem">تصفحته مؤخراً — استكمل المقارنة</h2>
          <button type="button" id="clear-recent-viewed-btn" class="btn-xs">مسح السجل</button>
        </div>
        <div class="recent-viewed-grid">
          ${recentResolved
            .map(({ entry, product }) => {
              const vKey = entry.variantKey;
              const name = product ? product.name : entry.name;
              const low = product ? getLowestAvailableCashPrice(product) : null;
              const archived = product && low === null ? getLastKnownArchivedPrice(product) : null;
              const amzHref = getProductAmazonLiveHref(product || name);
              return `
                <article class="recent-mini-card">
                  <div>
                    <a href="${productPath(vKey)}" class="recent-mini-title">${escapeHtml(name)}</a>
                    <div class="tabular-nums" style="font-size:0.82rem;font-weight:700;color:${low !== null ? 'var(--accent-primary)' : 'var(--status-warn)'};margin-top:0.3rem">
                      ${
                        low !== null
                          ? currencyFmt.format(low)
                          : archived !== null
                            ? `${currencyFmt.format(archived)} (سعر مرجعي)`
                            : 'تحقق من المتاجر'
                      }
                    </div>
                  </div>
                  <div style="display:flex;gap:0.4rem;flex-wrap:wrap">
                    <a href="${productPath(vKey)}" class="btn-xs btn-xs-primary" style="text-decoration:none;flex:1">التفاصيل</a>
                    <a href="${escapeHtml(amzHref)}" target="_blank" rel="noopener noreferrer sponsored" data-outbound-retailer="Amazon Egypt" data-offer-type="recent_viewed_amazon" data-product-category="${escapeHtml(entry.category || 'phones')}" class="btn-amazon-live btn-amazon-live-sm" style="flex:1">تحقق من السعر على أمازون ↗</a>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </div>
    `
      : '';

  hubEl.innerHTML = `${watchlistBannerHtml}${recentHtml}`;
  hubEl.classList.remove('hidden');

  const clearBtn = hubEl.querySelector('#clear-recent-viewed-btn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      saveRecentlyViewed([]);
      renderReturningVisitorHub(container);
    });
  }
}

function getProductImageUrls(product) {
  const urls = [];
  const pushClean = raw => {
    const clean = sanitizeImageUrl(raw);
    if (clean && !urls.includes(clean)) urls.push(clean);
  };
  pushClean(product?.imageUrl);
  if (Array.isArray(product?.images)) product.images.forEach(pushClean);
  if (Array.isArray(product?.offers)) {
    for (const o of product.offers) {
      pushClean(o?.imageUrl);
      if (Array.isArray(o?.images)) o.images.forEach(pushClean);
    }
  }
  return urls.slice(0, 4);
}

function getProductPrimaryImage(product) {
  return getProductImageUrls(product)[0] || null;
}

function getCategoryFallbackSvg(cat) {
  if (cat === 'fashion') {
    return `
      <svg class="product-card-media-icon" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"></path>
      </svg>
    `;
  }
  if (cat === 'gaming') {
    return `
      <svg class="product-card-media-icon" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="6" y1="12" x2="10" y2="12"></line>
        <line x1="8" y1="10" x2="8" y2="14"></line>
        <line x1="15" y1="13" x2="15.01" y2="13"></line>
        <line x1="18" y1="11" x2="18.01" y2="11"></line>
        <rect x="2" y="6" width="20" height="12" rx="4"></rect>
      </svg>
    `;
  }
  if (cat === 'tablets-wearables') {
    return `
      <svg class="product-card-media-icon" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
        <rect x="4" y="2" width="16" height="20" rx="2.5"></rect>
        <circle cx="12" cy="18" r="1"></circle>
      </svg>
    `;
  }
  if (cat === 'appliances' || cat === 'small-appliances') {
    return `
      <svg class="product-card-media-icon" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
        <rect x="2" y="4" width="20" height="13" rx="2"></rect>
        <path d="M8 21h8M12 17v4"></path>
      </svg>
    `;
  }
  if (cat === 'electronics') {
    return `
      <svg class="product-card-media-icon" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
        <rect x="3" y="4" width="18" height="12" rx="2"></rect>
        <path d="M2 20h20"></path>
      </svg>
    `;
  }
  return `
    <svg class="product-card-media-icon" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
      <rect x="6" y="2" width="12" height="20" rx="2.5"></rect>
      <circle cx="12" cy="18" r="1"></circle>
      <path d="M10 5h4"></path>
    </svg>
  `;
}

function renderMiniProductThumbHtml(product) {
  const imgUrl = getProductImageUrls(product)[0];
  if (!imgUrl) return '';
  return `<span class="preview-thumb-box"><img src="${escapeHtml(imgUrl)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="44" height="44" onerror="this.parentElement.style.display='none'"></span>`;
}

function renderProductVisualThumbnail(product) {
  const cat = product.category || 'phones';
  const imgUrl = getProductImageUrls(product)[0];
  const fallbackSvg = getCategoryFallbackSvg(cat);
  if (imgUrl) {
    return `
      <img class="product-card-photo-img" src="${escapeHtml(imgUrl)}" alt="${escapeHtml(product.name)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="280" height="210" onerror="this.style.display='none';this.nextElementSibling.classList.remove('hidden')">
      <span class="product-photo-fallback hidden">${fallbackSvg}</span>
    `;
  }
  return `<span class="product-photo-fallback">${fallbackSvg}</span>`;
}

function formatCompactCardTitle(product) {
  let raw = String(product?.name || '').trim();
  if (!raw) return 'منتج بدون اسم';
  // Trim trailing verbose spec lists after comma / vertical bar / screen-size spec dumps
  raw = raw
    .replace(/\s*\(\s*رام\s*\d+\s*GB\s*\)/gi, '')
    .replace(/\s*—\s*(?:ضمان دولي|مجدد|مستعمل)/g, '')
    .replace(/,\s*[^,]{12,}$/g, '')
    .replace(/\s+\d+(?:\.\d+)?["″]\s+(?:LTPO|Super|AMOLED|OLED|IPS|HD|FHD|QHD).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (raw.length > 56) {
    raw = raw.slice(0, 54).replace(/\s+\S*$/, '') + '…';
  }
  return raw || String(product?.name || '');
}

function createProductCardElement(product) {
  const vKey = product.variantKey || product.id || product.name;
  const isWatched = Boolean(state.watchlist[vKey]);
  const isCompared = state.compareList.includes(vKey);
  const savingsEval = evaluateProductSavings(product);
  const lowestOffer = savingsEval.lowestOffer;
  const lowestPrice = lowestOffer ? (lowestOffer.cashPrice ?? lowestOffer.price) : null;
  const historicObservation = lowestPrice === null ? getHistoricalPriceObservation(product) : null;
  const archivedPrice = historicObservation ? (historicObservation.cashPrice ?? historicObservation.price) : null;
  const catObj = CATEGORIES.find(c => c.id === product.category);
  const catLabel = catObj ? catObj.shortNameAr || catObj.nameAr : 'منتجات مصر';

  const { directOffers } = splitProductOffers(product);
  const liveStoreCount = savingsEval.retailerCount;
  const bestStoreName = lowestOffer?.retailer || directOffers[0]?.retailer || '';
  const savingsEgp = savingsEval.status === 'multi_store' ? savingsEval.estimatedSavingsEgp : 0;

  const latestTs = historicObservation ? Date.parse(historicObservation.checkedAt) : getProductLatestTimestamp(product);
  const latestLabel = latestTs ? dateFmt.format(new Date(latestTs)) : 'محدث دوريًا';

  const card = document.createElement('article');
  card.className = 'product-card';

  const isInternational = product.warranty === 'international';
  const warrantyLabel = isInternational
    ? 'ضمان دولي (قد لا يشمل الضريبة)'
    : formatWarrantyLabelAr(product);
  const conditionLabel =
    product.condition === 'used' ? 'مستعمل' : product.condition === 'refurbished' ? 'مجدد' : null;
  const compactTitle = formatCompactCardTitle(product);

  const isTechPerfCat = ['phones', 'electronics', 'tablets-wearables', 'gaming'].includes(product.category || 'phones');
  const perfEval = isTechPerfCat ? evaluateProductPerformance(product) : null;
  const serviceInfo = getBrandServiceInfo(product.brand);

  const specChips = [
    perfEval
      ? `<span class="spec-chip spec-chip-perf tabular-nums" title="${escapeHtml(perfEval.basisAr)}">${escapeHtml(perfEval.tierLabelAr)} · ${perfEval.score}/100</span>`
      : '',
    product.storage ? `<span class="spec-chip tabular-nums">${escapeHtml(product.storage)}</span>` : '',
    product.ram ? `<span class="spec-chip tabular-nums">رام ${escapeHtml(product.ram)}</span>` : '',
    `<span class="spec-chip ${isInternational ? 'spec-chip-warn' : ''}">${escapeHtml(warrantyLabel)}</span>`,
    serviceInfo.serviceTier === 'wide'
      ? `<span class="spec-chip spec-chip-service" title="${escapeHtml(serviceInfo.serviceLabelAr)}">صيانة منتشرة بمصر</span>`
      : '',
    conditionLabel ? `<span class="spec-chip spec-chip-warn">${escapeHtml(conditionLabel)}</span>` : ''
  ].filter(Boolean);

  card.innerHTML = `
    <div>
      <a href="${productPath(vKey)}" class="product-card-photo-stage" title="قارن أسعار ${escapeHtml(product.name)}">
        <span class="product-card-media-brand" aria-hidden="true">${escapeHtml(product.brand || catLabel)}</span>
        ${
          savingsEgp > 0
            ? `<span class="product-card-savings-tag tabular-nums" aria-hidden="true">وفّر ${currencyFmt.format(savingsEgp)}</span>`
            : liveStoreCount >= 2
              ? `<span class="product-card-savings-tag tabular-nums" aria-hidden="true">${liveStoreCount} متاجر الآن</span>`
              : product.storage
                ? `<span class="product-card-media-badge tabular-nums" aria-hidden="true">${escapeHtml(product.storage)}</span>`
                : ''
        }
        ${renderProductVisualThumbnail(product)}
      </a>

      <h2 class="product-card-title" title="${escapeHtml(product.name)}">
        <a href="${productPath(vKey)}">${escapeHtml(compactTitle)}</a>
      </h2>

      <div class="card-specs-row" aria-label="مواصفات النسخة">
        ${specChips.join('')}
      </div>

      <div class="price-highlight-row">
        <div>
          <div style="font-size:0.74rem;color:var(--text-muted)">
            ${
              lowestPrice !== null
                ? bestStoreName
                  ? `أقل كاش لدى ${escapeHtml(bestStoreName)}`
                  : 'أقل سعر نقدي مؤكد'
                : archivedPrice !== null
                  ? 'آخر سعر مرجعي (غير متوفر الآن)'
                  : 'السعر غير متاح حاليًا'
            }
          </div>
          <div class="lowest-price-val tabular-nums" style="${lowestPrice === null && archivedPrice !== null ? 'color:var(--text-secondary);font-size:1.02rem' : ''}">
            ${
              lowestPrice !== null
                ? currencyFmt.format(lowestPrice)
                : archivedPrice !== null
                  ? currencyFmt.format(archivedPrice)
                  : 'السعر غير متاح'
            }
          </div>
          <div style="font-size:0.72rem;color:var(--text-muted);margin-top:0.12rem">
            ${liveStoreCount >= 2 ? `<strong class="state-ok">مقارنة ${liveStoreCount} متاجر الآن</strong> · ` : liveStoreCount === 1 ? `<span>متجر واحد موثق حاليًا</span> · ` : ''}رصد: ${escapeHtml(latestLabel)}
          </div>
        </div>
      </div>
    </div>

    <div class="card-footer-block">
      <div class="card-footer-actions">
        <a href="${productPath(vKey)}" class="btn-primary" title="قارن الأسعار والضمان والشحن عبر المتاجر">
          ${liveStoreCount >= 2 ? `قارن الأسعار (${liveStoreCount} متاجر)` : 'عرض التفاصيل'}
        </a>
        <button type="button" class="btn-secondary compare-toggle-btn" data-vkey="${escapeHtml(vKey)}" aria-pressed="${isCompared}" title="أضف للمقارنة بين الأجهزة">
          ${isCompared ? '✓' : '+ قارن'}
        </button>
        <button type="button" class="btn-outline watch-toggle-btn" data-vkey="${escapeHtml(vKey)}" aria-pressed="${isWatched}" title="حفظ في قائمة المتابعة" aria-label="حفظ في قائمة المتابعة">
          ${isWatched ? '♥' : '♡'}
        </button>
      </div>
      <a href="${escapeHtml(getProductAmazonLiveHref(product))}" target="_blank" rel="noopener noreferrer sponsored" data-outbound-retailer="Amazon Egypt" data-offer-type="${product.amazonMatchVerified && product.amazonAsin ? 'verified_amazon_product' : 'live_amazon_check'}" data-product-category="${escapeHtml(product.category || '')}" class="card-amazon-subtle" title="${product.amazonMatchVerified && product.amazonAsin ? 'يفتح صفحة المنتج المطابق مباشرة على أمازون مصر' : 'يفتح صفحة البحث في أمازون مصر — السعر المعروض أعلاه يخص المتجر المذكور وليس أمازون'}">
        ${product.amazonMatchVerified && product.amazonAsin ? 'عرض المنتج على أمازون مصر ↗' : 'تحقق من السعر على أمازون ↗'}
      </a>
    </div>
  `;

  const watchBtn = card.querySelector('.watch-toggle-btn');
  if (watchBtn) {
    watchBtn.addEventListener('click', () => toggleWatchProduct(product));
  }

  const compareBtn = card.querySelector('.compare-toggle-btn');
  if (compareBtn) {
    compareBtn.addEventListener('click', () => toggleCompareProduct(product));
  }

  return card;
}

function renderCatalogView(container, isPhonesSection = false, seoContext = null) {
  let archivedBrandView = false;
  if (seoContext?.type === 'category' && seoContext.catMeta) {
    state.filters.category = seoContext.catMeta.id;
    state.browseMode = 'results';
    setDocumentMeta(
      `أسعار ${seoContext.catMeta.nameAr} في مصر`,
      seoContext.catMeta.descriptionAr || `قارن الأسعار النقدية (الكاش) لفئة ${seoContext.catMeta.nameAr} في المتاجر المصرية بالجنيه المصري.`,
      `/category/${seoContext.catMeta.slug}`
    );
  } else if (seoContext?.type === 'brand' && seoContext.brand) {
    state.filters.brand = seoContext.brand;
    state.browseMode = 'results';
    const brandProducts = state.catalog.filter(p => buildBrandSlug(p.brand || '') === seoContext.slug);
    const brandFresh = brandProducts.some(p => currentOffers(p.offers || []).length > 0);
    archivedBrandView = !brandFresh;
    const archiveAllowed = state.catalogManifest?.archiveSeo?.brandSlugs?.includes(seoContext.slug) &&
      brandProducts.filter(p => hasSubstantiveHistoricalRecord(p)).length >= 2;
    setDocumentMeta(
      archivedBrandView ? `مواصفات منتجات ${seoContext.brand} وسجل الأسعار التاريخي في مصر` : `أسعار منتجات ${seoContext.brand} في مصر`,
      archivedBrandView ? `مواصفات وقراءات تاريخية لمنتجات ${seoContext.brand}؛ لا يوجد سعر شراء حالي مؤكد خلال ٤٨ ساعة.` : `قارن الأسعار النقدية (الكاش) لأحدث منتجات ${seoContext.brand} عبر المتاجر المصرية المعتمدة بالجنيه المصري.`,
      `/brand/${seoContext.slug}`, { noindex: archivedBrandView && !archiveAllowed }
    );
  } else if (seoContext?.type === 'budget' && seoContext.preset) {
    state.browseMode = 'results';
    setDocumentMeta(
      `${seoContext.preset.labelAr} في مصر`,
      `${seoContext.preset.shortDescAr} — قارن أقل سعر نقدي كاش عبر المتاجر المصرية المعتمدة.`,
      `/budget/${seoContext.preset.slug || seoContext.preset.id}`
    );
  } else if (isPhonesSection) {
    state.filters.category = 'phones';
    state.browseMode = 'results';
    setDocumentMeta(
      'مقارنة أسعار الموبايلات في مصر',
      'قارن أسعار الموبايلات في المتاجر المصرية حسب السعة والرام وحالة الضمان بالجنيه المصري.',
      '/category/phones'
    );
  } else {
    setDocumentMeta(
      'مقارنة أسعار الموبايلات واللابتوب والأجهزة في مصر',
      'قارن الأسعار النقدية (الكاش) بالجنيه المصري للموبايلات واللابتوب وقطع الكمبيوتر والتابلت والساعات الذكية والشاشات والتكييفات وأجهزة الألعاب وأجهزة المطبخ عبر المتاجر المصرية المعتمدة.',
      '/',
      { brandFirst: true }
    );
  }

  const hasAnyActiveFilter = hasAnyActiveCatalogFilter();
  const isOverview = state.browseMode === 'overview' && !hasAnyActiveFilter && !isPhonesSection && !seoContext;
  if (!isOverview && !state.fullCatalogLoaded) {
    ensureFullCatalogLoaded().then(() => renderCatalogView(container, isPhonesSection, seoContext));
  }
  const canHydratePrerendered =
    container.dataset.prerenderedHome === 'true' &&
    isOverview &&
    !state.isLoading &&
    !state.catalogError &&
    state.catalogSource === 'production' &&
    state.catalog.length > 0 &&
    Boolean(container.querySelector('#home-latest-grid'));

  let matches = null;
  let filterCtx = null;
  if (!canHydratePrerendered) {
    delete container.dataset.prerenderedHome;

    if (state.filters.category && state.filters.category !== 'all') {
      state.budgetAssistantCategory = state.filters.category;
    }

    const showFiltersBar = !isOverview || state.filtersOpen || hasAnyActiveFilter;
    const EMPTY_FILTER_CTX = {
      brands: [],
      storages: [],
      rams: [],
      retailers: [],
      pricePresets: [],
      availabilityCounts: { all: state.catalog.length, inStock: 0, fresh: 0 },
      priceBounds: { min: null, max: null, step: 500 },
      showStorage: false,
      showRam: false,
      showRetailer: false,
      showPricePresets: false,
      sanitizedFilters: {}
    };

    if (showFiltersBar) {
      filterCtx = getContextualFilterConfig(state.catalog, state.filters);
      state.filters = { ...state.filters, ...filterCtx.sanitizedFilters };
    } else {
      filterCtx = EMPTY_FILTER_CTX;
    }

    matches = isOverview ? [] : getFilteredProducts();
    const metrics = state.coverage?.summary || state.homeSummary?.storeSummary;
    const activeCount = metrics?.activeMerchantsWithVerifiedSource ?? '—';
    const candidateCount = metrics?.independentMerchantsCount ?? (state.merchants.length || '—');
    const storeAvailability = storeAvailabilityCopy();
    const isLatestTab = state.browseMode === 'results' && state.filters.category === 'all' && state.filters.sort === 'latest' && !hasAnyActiveFilter;
    const isAllResultsTab = state.browseMode === 'results' && state.filters.category === 'all' && state.filters.sort !== 'latest' && !hasAnyActiveFilter;

    const TOP_CAT_IDS = ['phones', 'electronics', 'appliances', 'fashion'];
    const primaryCats = TOP_CAT_IDS.map(id => CATEGORIES.find(c => c.id === id)).filter(Boolean);
    const secondaryCats = CATEGORIES.filter(c => !TOP_CAT_IDS.includes(c.id));
    const isSecondaryActive = secondaryCats.some(c => c.id === state.filters.category) || isLatestTab || isAllResultsTab;
    const moreCatsOpen = Boolean(state.moreCatsOpen || isSecondaryActive);

    const activeSubFilterTokens = [];
    if (state.filters.brand !== 'all') {
      activeSubFilterTokens.push({ key: 'brand', label: `العلامة: ${state.filters.brand}` });
    }
    if (state.filters.storage !== 'all') {
      activeSubFilterTokens.push({ key: 'storage', label: `التخزين: ${state.filters.storage}` });
    }
    if (state.filters.ram !== 'all') {
      activeSubFilterTokens.push({ key: 'ram', label: `الرام: ${state.filters.ram}` });
    }
    if (state.filters.minRamGb !== '') {
      activeSubFilterTokens.push({ key: 'minRamGb', label: `الرام: ${state.filters.minRamGb}GB فأكثر` });
    }
    if (state.filters.minStorageGb !== '') {
      const stLbl = Number(state.filters.minStorageGb) >= 1024 ? `${Number(state.filters.minStorageGb) / 1024}TB فأكثر` : `${state.filters.minStorageGb}GB فأكثر`;
      activeSubFilterTokens.push({ key: 'minStorageGb', label: `التخزين: ${stLbl}` });
    }
    if (state.filters.warrantyLocalOnly) {
      activeSubFilterTokens.push({ key: 'warrantyLocalOnly', label: 'ضمان محلي رسمي فقط' });
    }
    if (state.filters.retailer !== 'all') {
      activeSubFilterTokens.push({ key: 'retailer', label: `المتجر: ${state.filters.retailer}` });
    }
    if (state.filters.availability === 'in_stock') {
      activeSubFilterTokens.push({ key: 'availability', label: 'التوفر: المتوفر فقط' });
    } else if (state.filters.availability === 'fresh_only') {
      activeSubFilterTokens.push({ key: 'availability', label: 'التوفر: متاح الآن (٤٨ ساعة)' });
    }
    if (state.filters.minPrice !== '' || state.filters.maxPrice !== '') {
      const minLbl = state.filters.minPrice !== '' ? `من ${currencyFmt.format(Number(state.filters.minPrice))}` : '';
      const maxLbl = state.filters.maxPrice !== '' ? `حتى ${currencyFmt.format(Number(state.filters.maxPrice))}` : '';
      activeSubFilterTokens.push({ key: 'price', label: `السعر: ${[minLbl, maxLbl].filter(Boolean).join(' ')}` });
    }
    if (state.filters.query.trim()) {
      activeSubFilterTokens.push({ key: 'query', label: `البحث: ${state.filters.query.trim()}` });
    }

    const minPlaceholder =
      filterCtx.priceBounds.min !== null ? `من ${currencyFmt.format(filterCtx.priceBounds.min)}` : 'من (ج.م)';
    const maxPlaceholder =
      filterCtx.priceBounds.max !== null ? `إلى ${currencyFmt.format(filterCtx.priceBounds.max)}` : 'إلى (ج.م)';

    container.innerHTML = `
    <section class="hero-section hero-compact">
      <h1 class="hero-title">${escapeHtml(
        seoContext?.type === 'category' && seoContext.catMeta
          ? `أسعار ${seoContext.catMeta.nameAr} في مصر`
          : seoContext?.type === 'brand' && seoContext.brand
            ? (archivedBrandView ? `مواصفات منتجات ${seoContext.brand} وسجل الأسعار التاريخي في مصر` : `أسعار منتجات ${seoContext.brand} في مصر`)
            : seoContext?.type === 'budget' && seoContext.preset
              ? `${seoContext.preset.labelAr} في مصر`
              : isPhonesSection
                ? 'أسعار الموبايلات والهواتف الذكية في مصر'
                : 'قارن أسعار الكاش في مصر قبل ما تشتري'
      )}</h1>
      ${archivedBrandView ? '<p class="state-warn" id="archive-brand-notice">لا يوجد سعر شراء حالي مؤكد لهذه العلامة خلال آخر ٤٨ ساعة. الأسعار المؤرخة أدناه للمرجع فقط؛ تحقق لدى المتجر.</p>' : ''}

      <div class="search-bar-wrapper">
        <label for="search" class="sr-only">بحث بالمنتج أو العلامة أو الموديل أو المتجر</label>
        <input id="search" type="search" class="search-input" value="${escapeHtml(state.filters.query)}" placeholder="ابحث باسم الموديل: iPhone 17، S25 Ultra، لابتوب، تكييف، أزياء...">
        <button type="button" id="general-search-submit-btn" class="btn-primary">ابحث</button>
        ${hasAnyActiveFilter || !isOverview ? `<button type="button" id="clear-general-search-btn" class="btn-secondary">الرئيسية</button>` : ''}
      </div>

      <div class="hero-kicker" style="margin-top:0.75rem;margin-bottom:0">
        <span>السجل: <strong class="tabular-nums">${candidateCount}</strong> متجرًا</span>
        <span aria-hidden="true">·</span>
        <span>بمصدر أسعار: <strong class="tabular-nums">${activeCount}</strong></span>
        <span aria-hidden="true">·</span>
        <span class="state-ok" id="store-availability-summary">${escapeHtml(storeAvailability)}</span>
        ${state.catalogSource === 'test-fixture' ? `<span aria-hidden="true">·</span><span class="state-warn">وضع اختبار</span>` : ''}
      </div>
      <p class="price-status sr-only" role="status">${isOverview ? 'إحصاءات الكتالوج حسب آخر تحديث' : escapeHtml(catalogSummary(matches))}</p>
    </section>

    <div class="category-strip" role="group" aria-label="أهم فئات المنتجات">
      <button type="button" aria-pressed="${isOverview ? 'true' : 'false'}" class="cat-tab ${isOverview ? 'active' : ''}" data-mode="overview">الرئيسية</button>
      ${primaryCats
        .map(
          c => `
        <button type="button" aria-pressed="${state.filters.category === c.id ? 'true' : 'false'}" class="cat-tab ${state.filters.category === c.id ? 'active' : ''}" data-cat="${c.id}">
          ${escapeHtml(c.shortNameAr || c.nameAr)}
        </button>
      `
        )
        .join('')}
      <button type="button" id="toggle-more-cats-btn" class="cat-tab ${moreCatsOpen ? 'active' : ''}" aria-expanded="${moreCatsOpen}">
        ${moreCatsOpen ? 'إخفاء باقي الفئات ▴' : `فئات أخرى (${secondaryCats.length}) ▾`}
      </button>
      ${
        isOverview
          ? `<button type="button" id="toggle-filters-btn" class="cat-tab ${showFiltersBar ? 'active' : ''}" aria-expanded="${showFiltersBar}">فلاتر السعر ⚙</button>`
          : ''
      }
    </div>

    <div id="more-cats-panel" class="category-strip cat-more-panel ${moreCatsOpen ? '' : 'hidden'}" role="group" aria-label="فئات إضافية">
      ${secondaryCats
        .map(
          c => `
        <button type="button" aria-pressed="${state.filters.category === c.id ? 'true' : 'false'}" class="cat-tab ${state.filters.category === c.id ? 'active' : ''}" data-cat="${c.id}">
          ${escapeHtml(c.shortNameAr || c.nameAr)}
        </button>
      `
        )
        .join('')}
      <button type="button" aria-pressed="${isLatestTab ? 'true' : 'false'}" class="cat-tab ${isLatestTab ? 'active' : ''}" data-mode="latest">الأحدث</button>
      <button type="button" aria-pressed="${isAllResultsTab ? 'true' : 'false'}" class="cat-tab ${isAllResultsTab ? 'active' : ''}" data-mode="all-results">كل المنتجات</button>
    </div>

    ${!isOverview ? buildQuickBudgetPresetsHtml() : ''}

    <section class="filters-bar ${showFiltersBar ? '' : 'hidden'}" aria-label="فلاتر البحث والفرز المخصصة">
      ${
        filterCtx.showBrand
          ? `
      <div class="filter-group">
        <label for="filter-brand" class="filter-label">العلامة التجارية</label>
        <select id="filter-brand" class="filter-select">
          <option value="all">كل العلامات (${filterCtx.brands.length})</option>
          ${filterCtx.brands
            .map(
              b => `<option value="${escapeHtml(b.value)}" ${state.filters.brand === b.value ? 'selected' : ''}>${escapeHtml(b.value)} (${b.count})</option>`
            )
            .join('')}
        </select>
      </div>
      `
          : ''
      }

      ${
        filterCtx.showStorage
          ? `
      <div class="filter-group">
        <label for="filter-storage" class="filter-label">سعة التخزين</label>
        <select id="filter-storage" class="filter-select">
          <option value="all">كل السعات</option>
          ${filterCtx.storages
            .map(
              s => `<option value="${escapeHtml(s.value)}" ${state.filters.storage === s.value ? 'selected' : ''}>${escapeHtml(s.value)} (${s.count})</option>`
            )
            .join('')}
        </select>
      </div>
      `
          : ''
      }

      ${
        filterCtx.showRam
          ? `
      <div class="filter-group">
        <label for="filter-ram" class="filter-label">الرام (RAM)</label>
        <select id="filter-ram" class="filter-select">
          <option value="all">كل السعات</option>
          ${filterCtx.rams
            .map(
              r => `<option value="${escapeHtml(r.value)}" ${state.filters.ram === r.value ? 'selected' : ''}>${escapeHtml(r.value)} (${r.count})</option>`
            )
            .join('')}
        </select>
      </div>
      `
          : ''
      }

      ${
        filterCtx.showRetailer
          ? `
      <div class="filter-group">
        <label for="filter-retailer" class="filter-label">المتجر</label>
        <select id="filter-retailer" class="filter-select">
          <option value="all">كل المتاجر (${filterCtx.retailers.length})</option>
          ${filterCtx.retailers
            .map(
              r => `<option value="${escapeHtml(r.value)}" ${state.filters.retailer === r.value ? 'selected' : ''}>${escapeHtml(r.value)} (${r.count})</option>`
            )
            .join('')}
        </select>
      </div>
      `
          : ''
      }

      <div class="filter-group">
        <label for="filter-avail" class="filter-label">التوفر وحداثة التحقق</label>
        <select id="filter-avail" class="filter-select">
          <option value="all" ${state.filters.availability === 'all' ? 'selected' : ''}>كل المنتجات (${filterCtx.availabilityCounts.all})</option>
          <option value="in_stock" ${state.filters.availability === 'in_stock' ? 'selected' : ''}>المتوفر فقط (${filterCtx.availabilityCounts.inStock})</option>
          <option value="fresh_only" ${state.filters.availability === 'fresh_only' ? 'selected' : ''}>متوفر ومحدث الآن (${filterCtx.availabilityCounts.fresh})</option>
        </select>
      </div>

      ${
        filterCtx.showPricePresets
          ? `
      <div class="filter-group">
        <label for="filter-price-preset" class="filter-label">الفئة السعرية المناسبة</label>
        <select id="filter-price-preset" class="filter-select">
          <option value="all" ${state.filters.pricePreset === 'all' ? 'selected' : ''}>كل الأسعار</option>
          ${filterCtx.pricePresets
            .map(
              pr => `<option value="${escapeHtml(pr.key)}" ${state.filters.pricePreset === pr.key ? 'selected' : ''}>${escapeHtml(pr.labelAr)} (${pr.count})</option>`
            )
            .join('')}
          <option value="custom" ${state.filters.pricePreset === 'custom' ? 'selected' : ''}>نطاق مخصص (من - إلى)</option>
        </select>
      </div>
      `
          : ''
      }

      <div class="filter-group filter-group-price">
        <label for="filter-min-price" class="filter-label">نطاق السعر النقدي (من - إلى ج.م)</label>
        <div class="price-range-inputs">
          <input id="filter-min-price" type="number" inputmode="numeric" min="0" step="${filterCtx.priceBounds.step}" class="filter-select tabular-nums" value="${escapeHtml(state.filters.minPrice)}" placeholder="${escapeHtml(minPlaceholder)}" aria-label="أقل سعر بالجنيه المصري">
          <span class="price-range-sep" aria-hidden="true">–</span>
          <input id="filter-max-price" type="number" inputmode="numeric" min="0" step="${filterCtx.priceBounds.step}" class="filter-select tabular-nums" value="${escapeHtml(state.filters.maxPrice)}" placeholder="${escapeHtml(maxPlaceholder)}" aria-label="أعلى سعر بالجنيه المصري">
        </div>
      </div>

      <div class="filter-group">
        <label for="filter-sort" class="filter-label">الفرز حسب</label>
        <select id="filter-sort" class="filter-select">
          <option value="performance_desc" ${state.filters.sort === 'performance_desc' ? 'selected' : ''}>الأعلى أداءً (فئة الهاردوير)</option>
          <option value="value_desc" ${state.filters.sort === 'value_desc' ? 'selected' : ''}>أفضل قيمة مقابل السعر</option>
          <option value="price_asc" ${state.filters.sort === 'price_asc' ? 'selected' : ''}>السعر النقدي: الأقل أولًا</option>
          <option value="price_desc" ${state.filters.sort === 'price_desc' ? 'selected' : ''}>السعر النقدي: الأعلى أولًا</option>
          <option value="latest" ${state.filters.sort === 'latest' ? 'selected' : ''}>الأحدث تحديثًا</option>
          <option value="offers_count" ${state.filters.sort === 'offers_count' ? 'selected' : ''}>عدد عروض المتاجر</option>
        </select>
      </div>

      ${
        activeSubFilterTokens.length > 0
          ? `
      <div class="active-filters-strip" aria-label="الاختيارات المفعّلة حاليًا">
        <span class="active-filters-label">الفلاتر المفعّلة:</span>
        ${activeSubFilterTokens
          .map(
            tok =>
              `<button type="button" class="active-filter-token" data-remove-filter="${escapeHtml(tok.key)}" title="إزالة هذا الفلتر">${escapeHtml(tok.label)} <span aria-hidden="true">×</span></button>`
          )
          .join('')}
        <button type="button" id="clear-subfilters-btn" class="active-filter-clear">مسح الفلاتر</button>
      </div>
      `
          : ''
      }
    </section>

    <div class="results-toolbar">
      <p id="status" class="status-message" role="status" style="margin:0"></p>
      <button type="button" id="back-to-categories-btn" class="btn-outline ${isOverview ? 'hidden' : ''}" style="min-height:44px;padding:0.35rem 0.8rem;font-size:0.84rem">العودة لتصنيفات الرئيسية</button>
    </div>
    <section id="results" aria-label="نتائج المقارنة"></section>
  `;
  } else {
    delete container.dataset.prerenderedHome;
  }

  bindQuickBudgetPresets(container, container);

  const searchInput = container.querySelector('#search');
  if (searchInput) {
    searchInput.addEventListener('input', e => {
      state.filters.query = e.target.value;
      state.visibleLimit = 24;
      if (state.filters.query.trim()) {
        state.browseMode = 'results';
        state.filtersOpen = true;
      }
      renderResultsList(container);
    });
    searchInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        state.filters.query = searchInput.value;
        state.browseMode = 'results';
        state.visibleLimit = 24;
        if (state.filters.query.trim()) {
          trackPriceHubEvent('product_search', { query_length: Math.min(80, state.filters.query.trim().length) });
        }
        renderCatalogView(container, false);
        container.querySelector('#results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  const searchSubmitBtn = container.querySelector('#general-search-submit-btn');
  if (searchSubmitBtn) {
    searchSubmitBtn.addEventListener('click', () => {
      if (searchInput) state.filters.query = searchInput.value;
      state.browseMode = 'results';
      state.visibleLimit = 24;
      if (state.filters.query.trim()) {
        trackPriceHubEvent('product_search', { query_length: Math.min(80, state.filters.query.trim().length) });
      }
      renderCatalogView(container, false);
      container.querySelector('#results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const clearGeneralBtn = container.querySelector('#clear-general-search-btn');
  if (clearGeneralBtn) {
    clearGeneralBtn.addEventListener('click', () => {
      resetCatalogBrowseState();
      renderCatalogView(container, false);
    });
  }

  const backToCatsBtn = container.querySelector('#back-to-categories-btn');
  if (backToCatsBtn) {
    backToCatsBtn.addEventListener('click', () => {
      resetCatalogBrowseState();
      renderCatalogView(container, false);
    });
  }

  const toggleFiltersBtn = container.querySelector('#toggle-filters-btn');
  if (toggleFiltersBtn) {
    toggleFiltersBtn.addEventListener('click', () => {
      state.filtersOpen = !state.filtersOpen;
      renderCatalogView(container, false);
    });
  }

  const toggleMoreCatsBtn = container.querySelector('#toggle-more-cats-btn');
  if (toggleMoreCatsBtn) {
    toggleMoreCatsBtn.addEventListener('click', () => {
      state.moreCatsOpen = !state.moreCatsOpen;
      renderCatalogView(container, false);
    });
  }

  for (const tab of container.querySelectorAll('.cat-tab')) {
    if (tab.id === 'toggle-more-cats-btn' || tab.id === 'toggle-filters-btn') continue;
    tab.addEventListener('click', () => {
      const mode = tab.dataset.mode;
      const cat = tab.dataset.cat;
      state.visibleLimit = 24;
      if (mode === 'overview') {
        resetCatalogBrowseState();
      } else if (mode === 'latest') {
        resetCatalogSubFilters({ keepCategory: false });
        state.browseMode = 'results';
        state.filters.category = 'all';
        state.filters.sort = 'latest';
      } else if (mode === 'all-results') {
        resetCatalogSubFilters({ keepCategory: false });
        state.browseMode = 'results';
        state.filters.category = 'all';
        if (state.filters.sort === 'latest') state.filters.sort = 'price_asc';
      } else if (cat) {
        const isSwitchingCat = state.filters.category !== cat;
        if (isSwitchingCat) {
          resetCatalogSubFilters({ keepCategory: false });
        } else {
          state.activePresetId = null;
          state.filters.keywords = null;
        }
        state.browseMode = 'results';
        state.filters.category = cat;
        state.budgetAssistantCategory = cat;
      }
      renderCatalogView(container, false);
    });
  }

  for (const removeBtn of container.querySelectorAll('[data-remove-filter]')) {
    removeBtn.addEventListener('click', () => {
      const key = removeBtn.dataset.removeFilter;
      if (key === 'price') {
        state.filters.minPrice = '';
        state.filters.maxPrice = '';
        state.filters.pricePreset = 'all';
        state.activePresetId = null;
      } else if (key === 'query') {
        state.filters.query = '';
      } else if (key === 'minRamGb') {
        state.filters.minRamGb = '';
      } else if (key === 'minStorageGb') {
        state.filters.minStorageGb = '';
      } else if (key === 'warrantyLocalOnly') {
        state.filters.warrantyLocalOnly = false;
      } else if (key && key in state.filters) {
        state.filters[key] = 'all';
      }
      state.visibleLimit = 24;
      renderCatalogView(container, false);
    });
  }

  const clearSubFiltersBtn = container.querySelector('#clear-subfilters-btn');
  if (clearSubFiltersBtn) {
    clearSubFiltersBtn.addEventListener('click', () => {
      resetCatalogSubFilters({ keepCategory: true });
      renderCatalogView(container, false);
    });
  }

  const bindSelect = (selector, key) => {
    const el = container.querySelector(selector);
    if (el) {
      el.addEventListener('change', e => {
        state.filters[key] = e.target.value;
        state.browseMode = 'results';
        state.visibleLimit = 24;
        renderCatalogView(container, false);
      });
    }
  };

  bindSelect('#filter-brand', 'brand');
  bindSelect('#filter-storage', 'storage');
  bindSelect('#filter-ram', 'ram');
  bindSelect('#filter-retailer', 'retailer');
  bindSelect('#filter-avail', 'availability');
  bindSelect('#filter-sort', 'sort');

  const presetSelect = container.querySelector('#filter-price-preset');
  const minPriceInput = container.querySelector('#filter-min-price');
  const maxPriceInput = container.querySelector('#filter-max-price');
  const activePricePresets = filterCtx?.pricePresets || [];

  const syncPresetFromBounds = () => {
    const minV = String(state.filters.minPrice || '').trim();
    const maxV = String(state.filters.maxPrice || '').trim();
    if (!minV && !maxV) {
      state.filters.pricePreset = 'all';
    } else {
      const key = `${minV || '0'}-${maxV}`;
      const matched = activePricePresets.find(p => p.key === key);
      state.filters.pricePreset = matched ? matched.key : 'custom';
    }
    if (presetSelect) presetSelect.value = state.filters.pricePreset;
  };

  if (presetSelect) {
    presetSelect.addEventListener('change', e => {
      const val = e.target.value;
      state.filters.pricePreset = val;
      state.activePresetId = null;
      if (val === 'all') {
        state.filters.minPrice = '';
        state.filters.maxPrice = '';
      } else if (val === 'custom') {
        if (minPriceInput) minPriceInput.focus();
        return;
      } else {
        const [minPart, maxPart] = val.split('-');
        state.filters.minPrice = minPart && minPart !== '0' ? minPart : '';
        state.filters.maxPrice = maxPart || '';
      }
      if (minPriceInput) minPriceInput.value = state.filters.minPrice;
      if (maxPriceInput) maxPriceInput.value = state.filters.maxPrice;
      state.browseMode = 'results';
      state.visibleLimit = 24;
      renderCatalogView(container, false);
    });
  }

  if (minPriceInput) {
    minPriceInput.addEventListener('input', e => {
      state.filters.minPrice = e.target.value.trim();
      state.activePresetId = null;
      state.visibleLimit = 24;
      if (state.filters.minPrice || state.filters.maxPrice) state.browseMode = 'results';
      syncPresetFromBounds();
      renderResultsList(container);
    });
    minPriceInput.addEventListener('change', () => {
      renderCatalogView(container, false);
    });
  }

  if (maxPriceInput) {
    maxPriceInput.addEventListener('input', e => {
      state.filters.maxPrice = e.target.value.trim();
      state.activePresetId = null;
      state.visibleLimit = 24;
      if (state.filters.minPrice || state.filters.maxPrice) state.browseMode = 'results';
      syncPresetFromBounds();
      renderResultsList(container);
    });
    maxPriceInput.addEventListener('change', () => {
      renderCatalogView(container, false);
    });
  }

  if (canHydratePrerendered) {
    hydratePrerenderedHomepageOverview(container);
  } else {
    renderResultsList(container, matches);
  }
}

function hydratePrerenderedHomepageOverview(container) {
  for (const btn of container.querySelectorAll('.open-category-card-btn')) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.cardKey;
      state.browseMode = 'results';
      state.visibleLimit = 24;
      state.filters.category = key;
      renderCatalogView(container, false);
      container.querySelector('#results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const spotlightLatestBtn = container.querySelector('#home-spotlight-latest-btn');
  if (spotlightLatestBtn) {
    spotlightLatestBtn.addEventListener('click', () => {
      state.browseMode = 'results';
      state.filters.category = 'all';
      state.filters.sort = 'latest';
      state.visibleLimit = 24;
      renderCatalogView(container, false);
      container.querySelector('#results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const viewAllLatestBtn = container.querySelector('#home-view-all-latest-btn');
  if (viewAllLatestBtn) {
    viewAllLatestBtn.addEventListener('click', () => {
      state.browseMode = 'results';
      state.filters.category = 'all';
      state.filters.sort = 'latest';
      state.visibleLimit = 24;
      renderCatalogView(container, false);
      container.querySelector('#results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const viewAllProductsBtn = container.querySelector('#home-view-all-products-btn');
  if (viewAllProductsBtn) {
    viewAllProductsBtn.addEventListener('click', () => {
      state.browseMode = 'results';
      state.filters.category = 'all';
      state.filters.sort = 'price_asc';
      state.visibleLimit = 24;
      renderCatalogView(container, false);
      container.querySelector('#results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const catalogByKey = new Map(state.catalog.map(p => [p.variantKey || p.id || p.name, p]));
  for (const btn of container.querySelectorAll('.watch-toggle-btn')) {
    const vKey = btn.dataset.vkey;
    const product = catalogByKey.get(vKey);
    if (!product) continue;
    const isWatched = Boolean(state.watchlist[vKey]);
    if (isWatched) {
      btn.setAttribute('aria-pressed', 'true');
      btn.textContent = 'بالمفضلة ✓';
    }
    btn.addEventListener('click', () => toggleWatchProduct(product));
  }

  for (const btn of container.querySelectorAll('.compare-toggle-btn')) {
    const vKey = btn.dataset.vkey;
    const product = catalogByKey.get(vKey);
    if (!product) continue;
    const isCompared = state.compareList.includes(vKey);
    if (isCompared) {
      btn.setAttribute('aria-pressed', 'true');
      btn.textContent = 'بالمقارنة ✓';
    }
    btn.addEventListener('click', () => toggleCompareProduct(product));
  }

  renderReturningVisitorHub(container);
}

function getHomeOverviewData() {
  if (!state.fullCatalogLoaded && state.homeSummary) {
    const hs = state.homeSummary;
    const latestTimeLabel = hs.latestTopTs ? dateFmt.format(new Date(hs.latestTopTs)) : 'محدث دوريًا';
    return {
      latestProducts: { length: hs.totalProducts || state.catalog.length },
      totalProducts: hs.totalProducts || state.catalog.length,
      topShowcaseCards: selectFeaturedComparisons(hs.topShowcaseCards || [], state.homepageConfig?.featuredVariantKeys),
      multiStoreLiveCount: hs.multiStoreLiveCount || 0,
      latestHighlightCards: hs.latestHighlightCards || [],
      categoryCards: (hs.categoryCards || []).map(c => ({
        ...c,
        minP: null,
        kicker: `${c.count} نسخة مسجلة`
      })),
      topBrands: hs.topBrands || [],
      latestTimeLabel,
      topLiveSavingsDeals: [] // Never present build-time savings as live before the full catalog is verified.
    };
  }
  // Recompute freshness on rendering; array identity alone is not a valid clock-sensitive cache key.
  const catalog = state.catalog || [];
  const cfg = state.homepageConfig || {};
  const catBuckets = new Map();
  for (const cat of CATEGORIES) {
    catBuckets.set(cat.id, {
      id: cat.id,
      slug: cat.slug || cat.id,
      title: cat.nameAr,
      desc: cat.descriptionAr || `قارن الأسعار النقدية (الكاش) لمنتجات ${cat.nameAr} في مصر.`,
      ctaLabel: `تصفح ${cat.shortNameAr || cat.nameAr}`,
      count: 0,
      minP: null,
      items: []
    });
  }

  const brandCountsMap = new Map();
  const latestRows = [];
  const multiStoreProducts = [];
  let multiStoreLiveCount = 0;

  for (const p of catalog) {
    const live = currentOffers(p.offers || []);
    const liveStores = new Set();
    let lowestLivePrice = null;
    for (const o of live) {
      if (o.merchantId || o.retailer) liveStores.add(o.merchantId || o.retailer);
      const pr = o.cashPrice ?? o.price;
      if (typeof pr === 'number' && Number.isFinite(pr) && pr > 0) {
        if (lowestLivePrice === null || pr < lowestLivePrice) lowestLivePrice = pr;
      }
    }
    const storeCount = liveStores.size;
    if (storeCount >= 2) {
      multiStoreLiveCount += 1;
      multiStoreProducts.push(p);
    }

    const ts = getProductLatestTimestamp(p);
    latestRows.push({ p, ts, storeCount });

    const catId = p.category || 'phones';
    const bucket = catBuckets.get(catId);
    if (bucket) {
      bucket.count += 1;
      if (lowestLivePrice !== null && (bucket.minP === null || lowestLivePrice < bucket.minP)) {
        bucket.minP = lowestLivePrice;
      }
      if (bucket.items.length < 12) {
        bucket.items.push({ p, ts });
      }
    }

    if (p.brand && p.brand !== 'غير محدد') {
      brandCountsMap.set(p.brand, (brandCountsMap.get(p.brand) || 0) + 1);
    }
  }

  latestRows.sort((a, b) => b.ts - a.ts || b.storeCount - a.storeCount);
  const latestProducts = latestRows.map(x => x.p);

  const topShowcaseCards = selectFeaturedComparisons(catalog, cfg.featuredVariantKeys);
  const topShowcaseSet = new Set(topShowcaseCards);
  const latestHighlightCards = latestProducts.filter(p => !topShowcaseSet.has(p)).slice(0, 6);

  const categoryCards = [];
  for (const bucket of catBuckets.values()) {
    bucket.items.sort((a, b) => b.ts - a.ts);
    categoryCards.push({
      key: bucket.id,
      slug: bucket.slug,
      count: bucket.count,
      kicker:
        bucket.minP !== null
          ? `${bucket.count} نسخة · تبدأ من ${currencyFmt.format(bucket.minP)}`
          : `${bucket.count} نسخة مسجلة`,
      title: bucket.title,
      desc: bucket.desc,
      preview: bucket.items.slice(0, 3).map(x => x.p),
      ctaLabel: `${bucket.ctaLabel} (${bucket.count})`
    });
  }

  const topBrands = Array.from(brandCountsMap.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14);

  const latestTopTs = latestRows[0]?.ts || 0;
  const latestTimeLabel = latestTopTs ? dateFmt.format(new Date(latestTopTs)) : 'محدث دوريًا';

  // Evaluate savings ONLY on multi-store live products (~49 instead of 929)
  const topLiveSavingsDeals = multiStoreProducts
    .map(p => {
      const ev = evaluateProductSavings(p);
      if (ev.status !== 'multi_store' || ev.estimatedSavingsEgp <= 0 || !ev.lowestOffer || !ev.highestOffer) return null;
      return {
        product: p,
        low: ev.lowestOffer,
        high: ev.highestOffer,
        lowP: ev.lowestOffer.cashPrice ?? ev.lowestOffer.price,
        highP: ev.highestOffer.cashPrice ?? ev.highestOffer.price,
        diff: ev.estimatedSavingsEgp,
        pct: ev.estimatedSavingsPercent,
        storeCount: ev.retailerCount,
        hasWarrantyDifference: ev.hasWarrantyDifference,
        warrantyLabels: ev.warrantyLabels
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.diff - a.diff)
    .slice(0, 6);

  return {
    latestProducts,
    topShowcaseCards,
    multiStoreLiveCount,
    latestHighlightCards,
    categoryCards,
    topBrands,
    latestTimeLabel,
    topLiveSavingsDeals
  };
}

const DECISION_CATS = [
  { id: 'phones', label: 'موبايلات', coreCat: 'phones', subType: 'all' },
  { id: 'laptops', label: 'لابتوب فقط', coreCat: 'electronics', subType: 'laptop' },
  { id: 'pc-parts', label: 'شاشات وقطع كمبيوتر', coreCat: 'electronics', subType: 'pc_parts' },
  { id: 'tablets-wearables', label: 'تابلت وساعات', coreCat: 'tablets-wearables', subType: 'all' },
  { id: 'gaming', label: 'ألعاب', coreCat: 'gaming', subType: 'all' },
  { id: 'appliances', label: 'أجهزة منزلية', coreCat: 'appliances', subType: 'all' }
];

const DECISION_BUDGET_CHIPS = [10000, 15000, 20000, 30000, 50000, 80000];

function resolveDecisionCatMeta(catKey) {
  return DECISION_CATS.find(c => c.id === catKey) || DECISION_CATS[0];
}

function getDecisionBrandsForCategory(catKey) {
  const meta = resolveDecisionCatMeta(catKey);
  const counts = new Map();
  for (const p of state.catalog || []) {
    if ((p.category || 'phones') !== meta.coreCat) continue;
    if (meta.subType === 'laptop' && classifyElectronicsSubType(p) !== 'laptop') continue;
    if (meta.subType === 'pc_parts') {
      const st = classifyElectronicsSubType(p);
      if (st !== 'monitor' && st !== 'pc_component') continue;
    }
    if (!p.brand || p.brand === 'غير محدد') continue;
    counts.set(p.brand, (counts.get(p.brand) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24)
    .map(([b]) => b);
}

function getDecisionEngineMatches() {
  const meta = resolveDecisionCatMeta(state.decisionCategory);
  if (state.decisionPath === 'budget') {
    const win = computeBudgetWindow(state.decisionBudgetEgp, {
      strictFullRange: state.decisionStrictFullRange,
      windowSpanEgp: 10000
    });
    return filterCatalogProducts(state.catalog, {
      category: meta.coreCat,
      electronicsSubType: meta.subType,
      usagePreset: state.decisionUsagePreset || 'all',
      minPrice: win.minPrice > 0 ? String(win.minPrice) : '',
      maxPrice: win.maxPrice > 0 ? String(win.maxPrice) : '',
      warrantyLocalOnly: state.decisionWarrantyLocalOnly,
      availability: 'in_stock',
      sort: state.decisionSort || 'performance_desc'
    });
  }
  return filterCatalogProducts(state.catalog, {
    category: meta.coreCat,
    electronicsSubType: meta.subType,
    usagePreset: state.decisionUsagePreset || 'all',
    minRamGb: state.decisionMinRamGb,
    minStorageGb: state.decisionMinStorageGb,
    brand: state.decisionBrand,
    warrantyLocalOnly: state.decisionWarrantyLocalOnly,
    availability: 'in_stock',
    sort: 'price_asc'
  });
}

function buildDecisionEngineWidgetHtml() {
  const isBudget = state.decisionPath === 'budget';
  const win = computeBudgetWindow(state.decisionBudgetEgp, {
    strictFullRange: state.decisionStrictFullRange,
    windowSpanEgp: 10000
  });
  const brands = getDecisionBrandsForCategory(state.decisionCategory);
  const availableUsages = USAGE_PRESETS.filter(
    u => u.id === 'all' || u.cats.includes(state.decisionCategory)
  );
  if (!availableUsages.some(u => u.id === state.decisionUsagePreset)) {
    state.decisionUsagePreset = 'all';
  }
  const previewMatches = getDecisionEngineMatches();
  const rangeLabel = win.maxPrice > 0
    ? `يعرض الأجهزة المتوفرة بين <strong>${currencyFmt.format(win.minPrice)}</strong> و <strong>${currencyFmt.format(win.maxPrice)}</strong>${
        !state.decisionStrictFullRange && win.minPrice > 0 ? ' (أقرب 10,000 ج.م لميزانيتك)' : ''
      }`
    : 'أدخل ميزانيتك بالجنيه المصري لعرض أقوى الأجهزة المناسبة';

  return `
    <section id="decision-engine-widget" class="decision-engine-card" aria-labelledby="decision-engine-heading">
      <div class="decision-engine-head">
        <div>
          <span class="decision-kicker">دليل قرار الشراء الذكي في مصر</span>
          <h2 id="decision-engine-heading" class="decision-title">اختار جهازك بوضوح واطمئنان: بالميزانية أو بالمواصفات</h2>
          <p class="decision-sub">
            رتّبنا الأجهزة المتوفرة في مصر حسب <strong>فئة الأداء</strong> و<strong>السعر النقدي الموثق</strong> مع توضيح <strong>الضمان ومراكز الصيانة وقطع الغيار</strong> وروابط تحقق مباشرة من <strong>GSMArena</strong> و<strong>Notebookcheck</strong>.
          </p>
        </div>
      </div>

      <div class="decision-tabs" role="tablist" aria-label="طريقة اختيار الجهاز">
        <button type="button" role="tab" id="decision-tab-budget" class="decision-tab ${isBudget ? 'active' : ''}" aria-selected="${isBudget}" data-decision-path="budget">
          💰 معايا ميزانية محددة
          <span class="decision-tab-hint">أقوى أداء في حدود ميزانيتك (حتى 10,000 ج.م أقل)</span>
        </button>
        <button type="button" role="tab" id="decision-tab-specs" class="decision-tab ${!isBudget ? 'active' : ''}" aria-selected="${!isBudget}" data-decision-path="specs">
          ⚙️ عايز مواصفات معيّنة
          <span class="decision-tab-hint">بغض النظر عن السعر — هات أرخص كاش موثق</span>
        </button>
      </div>

      <div class="decision-cats-row" role="group" aria-label="اختر نوع الجهاز">
        ${DECISION_CATS.map(
          c => `<button type="button" class="decision-cat-chip ${state.decisionCategory === c.id ? 'active' : ''}" data-decision-cat="${c.id}" aria-pressed="${state.decisionCategory === c.id}">${c.label}</button>`
        ).join('')}
      </div>

      ${
        availableUsages.length > 1
          ? `
      <div class="decision-usage-block">
        <span class="filter-label" style="display:block;margin-bottom:0.35rem">استخدامك الأساسي إيه؟ (اختياري — يعطي أولوية لمواصفات استخدامك)</span>
        <div class="decision-chips-row" role="group" aria-label="اختر الاستخدام الأساسي">
          ${availableUsages
            .map(
              u => `<button type="button" class="decision-usage-chip ${state.decisionUsagePreset === u.id ? 'active' : ''}" data-decision-usage="${u.id}" aria-pressed="${state.decisionUsagePreset === u.id}">${u.labelAr}</button>`
            )
            .join('')}
        </div>
      </div>
      `
          : ''
      }

      ${
        isBudget
          ? `
        <div class="decision-panel" role="tabpanel" aria-labelledby="decision-tab-budget">
          <div class="decision-budget-grid">
            <div class="decision-field">
              <label for="decision-budget-input" class="filter-label">ميزانيتك بالجنيه المصري (ج.م)</label>
              <input id="decision-budget-input" type="number" inputmode="numeric" min="1000" step="1000" class="filter-select tabular-nums" value="${escapeHtml(state.decisionBudgetEgp)}" placeholder="مثال: 30000">
            </div>
            <div class="decision-field">
              <label for="decision-sort-select" class="filter-label">ترتيب النتائج داخل الميزانية</label>
              <select id="decision-sort-select" class="filter-select">
                <option value="performance_desc" ${state.decisionSort === 'performance_desc' ? 'selected' : ''}>الأعلى أداءً أولاً (فئة الهاردوير)</option>
                <option value="value_desc" ${state.decisionSort === 'value_desc' ? 'selected' : ''}>أفضل قيمة مقابل السعر</option>
                <option value="price_asc" ${state.decisionSort === 'price_asc' ? 'selected' : ''}>الأقل سعرًا كاش أولاً</option>
              </select>
            </div>
          </div>

          <div class="decision-chips-row" aria-label="ميزانيات شائعة">
            ${DECISION_BUDGET_CHIPS.map(
              amt => `<button type="button" class="decision-amount-chip tabular-nums ${Number(state.decisionBudgetEgp) === amt ? 'active' : ''}" data-decision-budget="${amt}">${(amt / 1000).toLocaleString('ar-EG')} ألف</button>`
            ).join('')}
          </div>

          <div id="decision-range-banner" class="decision-range-banner tabular-nums">
            <span>${rangeLabel}</span>
            <span class="decision-match-pill">متوفر الآن: <strong>${previewMatches.length}</strong> جهاز</span>
          </div>

          <div class="decision-toggles-row">
            <label class="decision-check-label">
              <input type="checkbox" id="decision-full-range-toggle" ${state.decisionStrictFullRange ? 'checked' : ''}>
              اعرض كل الأجهزة من 0 حتى الميزانية بالكامل
            </label>
            <label class="decision-check-label">
              <input type="checkbox" id="decision-warranty-toggle" ${state.decisionWarrantyLocalOnly ? 'checked' : ''}>
              ضمان محلي رسمي / وكيل معتمد في مصر فقط
            </label>
          </div>

          <div class="decision-actions-row">
            <button type="button" id="decision-apply-btn" class="btn-primary">
              اعرض أفضل الاختيارات (${previewMatches.length})
            </button>
            <button type="button" id="decision-compare-top3-btn" class="btn-secondary" ${previewMatches.length < 2 ? 'disabled' : ''}>
              ⚡ قارن أفضل 3 أجهزة تلقائيًا
            </button>
          </div>
        </div>
      `
          : `
        <div class="decision-panel" role="tabpanel" aria-labelledby="decision-tab-specs">
          <div class="decision-specs-grid">
            <div class="decision-field">
              <label for="decision-min-ram" class="filter-label">الحد الأدنى للرام (RAM)</label>
              <select id="decision-min-ram" class="filter-select">
                <option value="" ${state.decisionMinRamGb === '' ? 'selected' : ''}>أي رام</option>
                ${[4, 6, 8, 12, 16, 32]
                  .map(v => `<option value="${v}" ${String(state.decisionMinRamGb) === String(v) ? 'selected' : ''}>${v}GB فأكثر</option>`)
                  .join('')}
              </select>
            </div>
            <div class="decision-field">
              <label for="decision-min-storage" class="filter-label">الحد الأدنى للتخزين</label>
              <select id="decision-min-storage" class="filter-select">
                <option value="" ${state.decisionMinStorageGb === '' ? 'selected' : ''}>أي سعة تخزين</option>
                <option value="64" ${String(state.decisionMinStorageGb) === '64' ? 'selected' : ''}>64GB فأكثر</option>
                <option value="128" ${String(state.decisionMinStorageGb) === '128' ? 'selected' : ''}>128GB فأكثر</option>
                <option value="256" ${String(state.decisionMinStorageGb) === '256' ? 'selected' : ''}>256GB فأكثر</option>
                <option value="512" ${String(state.decisionMinStorageGb) === '512' ? 'selected' : ''}>512GB فأكثر</option>
                <option value="1024" ${String(state.decisionMinStorageGb) === '1024' ? 'selected' : ''}>1TB فأكثر</option>
              </select>
            </div>
            <div class="decision-field">
              <label for="decision-brand-select" class="filter-label">العلامة التجارية (اختياري)</label>
              <select id="decision-brand-select" class="filter-select">
                <option value="all" ${state.decisionBrand === 'all' ? 'selected' : ''}>كل البراندات (${brands.length})</option>
                ${brands
                  .map(b => `<option value="${escapeHtml(b)}" ${state.decisionBrand === b ? 'selected' : ''}>${escapeHtml(b)}</option>`)
                  .join('')}
              </select>
            </div>
          </div>

          <div class="decision-range-banner tabular-nums">
            <span>يعرض كل الأجهزة المطابقة لمواصفاتك مرتّبة من <strong>أقل سعر كاش موثق</strong> بغض النظر عن السعر</span>
            <span class="decision-match-pill">متوفر الآن: <strong>${previewMatches.length}</strong> جهاز</span>
          </div>

          <div class="decision-toggles-row">
            <label class="decision-check-label">
              <input type="checkbox" id="decision-warranty-toggle" ${state.decisionWarrantyLocalOnly ? 'checked' : ''}>
              ضمان محلي رسمي / وكيل معتمد في مصر فقط
            </label>
          </div>

          <div class="decision-actions-row">
            <button type="button" id="decision-apply-btn" class="btn-primary">
              هات أقل سعر كاش لهذه المواصفات (${previewMatches.length})
            </button>
            <button type="button" id="decision-compare-top3-btn" class="btn-secondary" ${previewMatches.length < 2 ? 'disabled' : ''}>
              ⚡ قارن أرخص 3 أجهزة تلقائيًا
            </button>
          </div>
        </div>
      `
      }
      <p class="decision-transparency-note">
        شفافية كاملة: مؤشر الأداء تقديري بناءً على فئة المعالج والرام والتخزين مع روابط تحقق مباشرة من GSMArena وNotebookcheck — بدون أي أرقام مختبرية مختلقة.
      </p>
    </section>
  `;
}

function buildHomeAdvisorPromoHtml() {
  return `
    <section id="home-advisor-promo" class="advisor-promo-card" aria-labelledby="home-advisor-promo-heading">
      <div class="advisor-promo-copy">
        <span class="decision-kicker">صفحة مستقلة لقرار الشراء الذكي</span>
        <h2 id="home-advisor-promo-heading" class="advisor-promo-title">🎯 مستشار الشراء في مصر — اختار بالميزانية أو بالمواصفات</h2>
        <p class="advisor-promo-desc">
          اكتب ميزانيتك (مثلاً <strong>30,000 ج.م</strong> لعرض أقوى الأجهزة بين <strong>20,000 و30,000 ج.م</strong> مرتبة بالأداء الأعلى) أو حدّد المواصفات المطلوبة، مع فصل <strong>اللابتوب فقط</strong> عن قطع الكمبيوتر ومقارنة الضمان والصيانة وقطع الغيار.
        </p>
      </div>
      <div class="advisor-promo-actions">
        <a href="${appPath(`/advisor?path=budget`)}" class="btn-primary">💰 معايا ميزانية محددة ←</a>
        <a href="${appPath(`/advisor?path=specs`)}" class="btn-secondary">⚙️ عايز مواصفات معيّنة ←</a>
      </div>
    </section>
  `;
}

function bindDecisionEngineWidget(wrapper, container, { inlineResults = false, onStateChange = null } = {}) {
  const widget = wrapper.querySelector('#decision-engine-widget');
  if (!widget) return;

  const rerenderWidgetOnly = () => {
    const tmp = document.createElement('div');
    tmp.innerHTML = buildDecisionEngineWidgetHtml().trim();
    const fresh = tmp.firstElementChild;
    if (fresh && widget.parentNode) {
      widget.parentNode.replaceChild(fresh, widget);
      bindDecisionEngineWidget(wrapper, container, { inlineResults, onStateChange });
    }
    if (typeof onStateChange === 'function') onStateChange();
  };

  for (const tab of widget.querySelectorAll('[data-decision-path]')) {
    tab.addEventListener('click', () => {
      const nextPath = tab.dataset.decisionPath;
      if (nextPath && nextPath !== state.decisionPath) {
        state.decisionPath = nextPath;
        rerenderWidgetOnly();
      }
    });
  }

  for (const catBtn of widget.querySelectorAll('[data-decision-cat]')) {
    catBtn.addEventListener('click', () => {
      state.decisionCategory = catBtn.dataset.decisionCat || 'phones';
      state.decisionBrand = 'all';
      rerenderWidgetOnly();
    });
  }

  for (const usageBtn of widget.querySelectorAll('[data-decision-usage]')) {
    usageBtn.addEventListener('click', () => {
      state.decisionUsagePreset = usageBtn.dataset.decisionUsage || 'all';
      rerenderWidgetOnly();
    });
  }

  for (const amtBtn of widget.querySelectorAll('[data-decision-budget]')) {
    amtBtn.addEventListener('click', () => {
      state.decisionBudgetEgp = Number(amtBtn.dataset.decisionBudget || 30000);
      rerenderWidgetOnly();
    });
  }

  const budgetInput = widget.querySelector('#decision-budget-input');
  if (budgetInput) {
    budgetInput.addEventListener('change', () => {
      const val = Number(budgetInput.value || 0);
      if (Number.isFinite(val) && val > 0) {
        state.decisionBudgetEgp = Math.round(val);
        rerenderWidgetOnly();
      }
    });
    budgetInput.addEventListener('input', () => {
      const val = Number(budgetInput.value || 0);
      if (!Number.isFinite(val) || val <= 0) return;
      state.decisionBudgetEgp = Math.round(val);
      const win = computeBudgetWindow(state.decisionBudgetEgp, {
        strictFullRange: state.decisionStrictFullRange,
        windowSpanEgp: 10000
      });
      const preview = getDecisionEngineMatches();
      const banner = widget.querySelector('#decision-range-banner');
      if (banner) {
        banner.innerHTML = `<span>يعرض الأجهزة المتوفرة بين <strong>${currencyFmt.format(win.minPrice)}</strong> و <strong>${currencyFmt.format(win.maxPrice)}</strong>${
          !state.decisionStrictFullRange && win.minPrice > 0 ? ' (أقرب 10,000 ج.م لميزانيتك)' : ''
        }</span><span class="decision-match-pill">متوفر الآن: <strong>${preview.length}</strong> جهاز</span>`;
      }
      const applyBtn = widget.querySelector('#decision-apply-btn');
      if (applyBtn) applyBtn.textContent = `اعرض أفضل الاختيارات (${preview.length})`;
      const cmpBtn = widget.querySelector('#decision-compare-top3-btn');
      if (cmpBtn) cmpBtn.disabled = preview.length < 2;
      if (typeof onStateChange === 'function') onStateChange();
    });
  }

  const sortSelect = widget.querySelector('#decision-sort-select');
  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      state.decisionSort = sortSelect.value || 'performance_desc';
      rerenderWidgetOnly();
    });
  }

  const fullRangeToggle = widget.querySelector('#decision-full-range-toggle');
  if (fullRangeToggle) {
    fullRangeToggle.addEventListener('change', () => {
      state.decisionStrictFullRange = Boolean(fullRangeToggle.checked);
      rerenderWidgetOnly();
    });
  }

  const warrantyToggle = widget.querySelector('#decision-warranty-toggle');
  if (warrantyToggle) {
    warrantyToggle.addEventListener('change', () => {
      state.decisionWarrantyLocalOnly = Boolean(warrantyToggle.checked);
      rerenderWidgetOnly();
    });
  }

  const minRamSel = widget.querySelector('#decision-min-ram');
  if (minRamSel) {
    minRamSel.addEventListener('change', () => {
      state.decisionMinRamGb = minRamSel.value;
      rerenderWidgetOnly();
    });
  }

  const minStorageSel = widget.querySelector('#decision-min-storage');
  if (minStorageSel) {
    minStorageSel.addEventListener('change', () => {
      state.decisionMinStorageGb = minStorageSel.value;
      rerenderWidgetOnly();
    });
  }

  const brandSel = widget.querySelector('#decision-brand-select');
  if (brandSel) {
    brandSel.addEventListener('change', () => {
      state.decisionBrand = brandSel.value || 'all';
      rerenderWidgetOnly();
    });
  }

  const applyBtn = widget.querySelector('#decision-apply-btn');
  if (applyBtn) {
    applyBtn.addEventListener('click', () => {
      trackPriceHubEvent('decision_engine_apply', {
        path: state.decisionPath,
        category: state.decisionCategory,
        usage: state.decisionUsagePreset || 'all',
        sort: state.decisionPath === 'budget' ? (state.decisionSort || 'performance_desc') : 'price_asc'
      });

      if (inlineResults) {
        if (typeof onStateChange === 'function') onStateChange();
        wrapper.querySelector('#advisor-results-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }

      const meta = resolveDecisionCatMeta(state.decisionCategory);
      resetCatalogSubFilters({ keepCategory: false });
      state.browseMode = 'results';
      state.filtersOpen = true;
      state.filters.category = meta.coreCat;
      state.filters.availability = 'in_stock';
      state.filters.warrantyLocalOnly = state.decisionWarrantyLocalOnly;

      if (state.decisionPath === 'budget') {
        const win = computeBudgetWindow(state.decisionBudgetEgp, {
          strictFullRange: state.decisionStrictFullRange,
          windowSpanEgp: 10000
        });
        state.filters.minPrice = win.minPrice > 0 ? String(win.minPrice) : '';
        state.filters.maxPrice = win.maxPrice > 0 ? String(win.maxPrice) : '';
        state.filters.pricePreset = 'custom';
        state.filters.sort = state.decisionSort || 'performance_desc';
      } else {
        state.filters.minRamGb = state.decisionMinRamGb;
        state.filters.minStorageGb = state.decisionMinStorageGb;
        state.filters.brand = state.decisionBrand;
        state.filters.sort = 'price_asc';
      }

      renderCatalogView(container, false);
      container.querySelector('#results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const compareTop3Btn = widget.querySelector('#decision-compare-top3-btn');
  if (compareTop3Btn) {
    compareTop3Btn.addEventListener('click', () => {
      const topMatches = getDecisionEngineMatches().slice(0, 3);
      if (topMatches.length < 2) return;
      const keys = topMatches.map(p => p.variantKey || p.id || p.name);
      saveCompareList(keys);
      trackPriceHubEvent('decision_engine_compare_top3', {
        path: state.decisionPath,
        category: state.decisionCategory,
        count: keys.length
      });
      history.pushState(null, '', appPath('/compare'));
      renderCurrentRoute();
      window.scrollTo(0, 0);
    });
  }
}

function renderAdvisorView(container) {
  setDocumentMeta(
    'مستشار الشراء الذكي في مصر — اختر بالميزانية أو بالمواصفات',
    'اختر أفضل موبايل أو لابتوب أو جهاز في مصر حسب ميزانيتك (حتى 10,000 ج.م أقل بأعلى أداء) أو حسب المواصفات المطلوبة مع مقارنة الضمان والصيانة وقطع الغيار وروابط GSMArena وNotebookcheck.'
  );

  if (!state.fullCatalogLoaded) {
    container.innerHTML = `<div class="state-box"><p>جارٍ تحميل الكتالوج الكامل لمستشار الشراء...</p></div>`;
    ensureFullCatalogLoaded().then(() => renderAdvisorView(container));
    return;
  }

  // Sync optional query parameters (?path=budget|specs&category=phones|laptops&budget=30000&usage=gaming)
  try {
    const params = new URLSearchParams(window.location.search);
    const qPath = params.get('path');
    if (qPath === 'budget' || qPath === 'specs') state.decisionPath = qPath;
    const qCat = params.get('category');
    if (qCat && DECISION_CATS.some(c => c.id === qCat)) state.decisionCategory = qCat;
    else if (qCat === 'electronics') state.decisionCategory = 'laptops';
    const qUsage = params.get('usage');
    if (qUsage && USAGE_PRESETS.some(u => u.id === qUsage)) state.decisionUsagePreset = qUsage;
    const qBudget = Number(params.get('budget') || 0);
    if (Number.isFinite(qBudget) && qBudget >= 1000) state.decisionBudgetEgp = Math.round(qBudget);
  } catch {
    // Ignore malformed query
  }

  let advisorLimit = 24;

  container.innerHTML = `
    <nav class="ssr-breadcrumbs" aria-label="مسار التنقل" style="margin-bottom:0.85rem">
      <a href="${appPath(`/`)}">الرئيسية</a> · <span>مستشار الشراء الذكي</span>
    </nav>
    <div id="advisor-page-wrap">
      <h1 class="hero-title">مستشار الشراء في مصر</h1>
      ${buildDecisionEngineWidgetHtml()}
      <section id="advisor-results-section" aria-label="نتائج مستشار الشراء">
        <div class="results-toolbar">
          <p id="advisor-results-status" class="status-message" role="status" style="margin:0"></p>
          <a href="${appPath(`/`)}" class="btn-outline" style="min-height:44px;padding:0.35rem 0.85rem;font-size:0.84rem">العودة للرئيسية</a>
        </div>
        <div id="advisor-results-grid" class="products-grid"></div>
        <div id="advisor-load-more-wrap" class="load-more-wrap"></div>
      </section>
    </div>
  `;

  const wrap = container.querySelector('#advisor-page-wrap');
  const grid = container.querySelector('#advisor-results-grid');
  const statusEl = container.querySelector('#advisor-results-status');
  const loadMoreWrap = container.querySelector('#advisor-load-more-wrap');

  const renderAdvisorResults = () => {
    const matches = getDecisionEngineMatches();
    const catLabel = resolveDecisionCatMeta(state.decisionCategory).label;
    if (statusEl) {
      if (state.decisionPath === 'budget') {
        const win = computeBudgetWindow(state.decisionBudgetEgp, {
          strictFullRange: state.decisionStrictFullRange,
          windowSpanEgp: 10000
        });
        statusEl.textContent = `تم العثور على ${matches.length} جهاز (${catLabel}) متوفر الآن بين ${currencyFmt.format(win.minPrice)} و ${currencyFmt.format(win.maxPrice)} — مرتبة بالأداء الأعلى`;
      } else {
        statusEl.textContent = `تم العثور على ${matches.length} جهاز (${catLabel}) مطابق لمواصفاتك — مرتبة من أقل سعر كاش موثق`;
      }
    }

    if (!grid) return;
    grid.innerHTML = '';
    if (matches.length === 0) {
      grid.innerHTML = `
        <div class="state-box" style="grid-column:1 / -1">
          <h3 style="margin-top:0">لا توجد أجهزة متوفرة حاليًا بهذه الشروط</h3>
          <p style="color:var(--text-secondary)">جرّب تفعيل خيار «عرض كل الأجهزة من 0 حتى الميزانية بالكامل» أو تعديل الميزانية أو تخفيف شرط الرام/الضمان المحلي.</p>
        </div>
      `;
      if (loadMoreWrap) loadMoreWrap.innerHTML = '';
      return;
    }

    const slice = matches.slice(0, advisorLimit);
    const frag = document.createDocumentFragment();
    slice.forEach((product, idx) => {
      const card = createProductCardElement(product);
      if (idx < 3) {
        const rank = idx + 1;
        const lowP = getLowestAvailableCashPrice(product);
        const liveStores = new Set(currentOffers(product.offers || []).map(o => o.merchantId || o.retailer)).size;
        const reason = explainTopChoiceAr(product, rank, {
          usagePreset: state.decisionUsagePreset,
          lowestCashPrice: lowP,
          storeCount: liveStores
        });
        const badge = document.createElement('div');
        badge.className = `advisor-rank-reason ${rank === 1 ? 'rank-1' : ''}`;
        badge.innerHTML = `<strong>${rank === 1 ? '🏆 اختيار #1' : `⭐ اختيار #${rank}`}:</strong> ${escapeHtml(reason)}`;
        card.prepend(badge);
      }
      frag.appendChild(card);
    });
    grid.appendChild(frag);

    if (loadMoreWrap) {
      if (matches.length > advisorLimit) {
        loadMoreWrap.innerHTML = `<button type="button" id="advisor-load-more-btn" class="btn-secondary">عرض المزيد (${matches.length - advisorLimit} جهاز متبقٍ)</button>`;
        loadMoreWrap.querySelector('#advisor-load-more-btn')?.addEventListener('click', () => {
          advisorLimit += 24;
          renderAdvisorResults();
        });
      } else {
        loadMoreWrap.innerHTML = '';
      }
    }
  };

  bindDecisionEngineWidget(wrap, container, {
    inlineResults: true,
    onStateChange: () => {
      advisorLimit = 24;
      renderAdvisorResults();
    }
  });
  renderAdvisorResults();
}

function renderHomepageOverview(container, statusEl, resultsEl) {
  const cfg = state.homepageConfig || {};
  const {
    latestProducts,
    topShowcaseCards,
    multiStoreLiveCount,
    latestHighlightCards,
    categoryCards,
    topBrands,
    latestTimeLabel,
    topLiveSavingsDeals
  } = getHomeOverviewData();

  statusEl.textContent = overviewAvailabilityCopy();

  const channelsCfg = cfg.socialChannels || {};
  const activeChannelLinks = [
    channelsCfg.whatsappChannelUrl
      ? { href: channelsCfg.whatsappChannelUrl, label: 'قناة واتساب للتخفيضات ↗' }
      : null,
    channelsCfg.telegramChannelUrl
      ? { href: channelsCfg.telegramChannelUrl, label: 'قناة تيليجرام للتخفيضات ↗' }
      : null,
    channelsCfg.facebookPageUrl
      ? { href: channelsCfg.facebookPageUrl, label: 'صفحة فيسبوك ↗' }
      : null
  ].filter(Boolean);

  const wrapper = document.createElement('div');
  wrapper.innerHTML = `
    ${
      cfg.announcementBanner
        ? `<div class="form-card" style="background:var(--accent-soft);border-color:#a7f3d0;padding:0.75rem 1rem;margin-bottom:1rem;font-size:0.88rem;font-weight:700;color:var(--accent-primary);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.5rem">
            <span>📢 ${escapeHtml(cfg.announcementBanner)}</span>
            ${
              activeChannelLinks.length > 0
                ? `<span style="display:inline-flex;gap:0.45rem;flex-wrap:wrap">${activeChannelLinks
                    .map(
                      ch =>
                        `<a href="${escapeHtml(ch.href)}" target="_blank" rel="noopener noreferrer" class="btn-outline" style="min-height:34px;padding:0.2rem 0.65rem;font-size:0.78rem">${escapeHtml(ch.label)}</a>`
                    )
                    .join('')}</span>`
                : ''
            }
          </div>`
        : ''
    }

    ${buildHomeAdvisorPromoHtml()}

    ${
      topLiveSavingsDeals.length > 0
        ? `
    <!-- Priority 2: Top Live Savings Strip (Verified Multi-Store Price Gaps <48h In-Stock Only) -->
    <section class="savings-deals-section" aria-labelledby="home-savings-deals-heading">
      <div class="home-section-header" style="margin-top:0">
        <div>
          <h2 id="home-savings-deals-heading" class="home-section-title">أفضل المقارنات والتوفير التقديري اليوم</h2>
          <span class="home-section-meta">توفير تقديري قبل الشحن لنسخ متوفرة الآن لدى متجرين مستقلين أو أكثر (خلال ٤٨ ساعة) — يُستبعد أي عرض قديم أو غير متاح</span>
        </div>
        <a href="${appPath(`/market-report`)}" class="btn-outline" style="min-height:44px;font-size:0.82rem;padding:0.35rem 0.75rem">كل فروق السوق اليوم ←</a>
      </div>
      <div class="savings-deals-grid">
        ${topLiveSavingsDeals
          .map(d => {
            const key = d.product.variantKey || d.product.id;
            const thumb = getProductPrimaryImage(d.product);
            const isIntl = d.low.warranty === 'international';
            return `
              <a href="${productPath(key)}" class="savings-deal-card" data-savings-deal="true" data-deal-name="${escapeHtml(d.product.name)}" data-deal-savings="${d.diff}" data-deal-cat="${escapeHtml(d.product.category || '')}">
                <div class="savings-deal-top">
                  ${
                    thumb
                      ? `<img src="${escapeHtml(thumb)}" alt="${escapeHtml(d.product.name)}" class="savings-deal-thumb" loading="eager" decoding="async" referrerpolicy="no-referrer" width="56" height="56" onerror="this.style.display='none'">`
                      : ''
                  }
                  <div style="min-width:0;flex:1">
                    <span class="savings-deal-badge tabular-nums">توفير تقديري ${currencyFmt.format(d.diff)} (${d.pct}%) قبل الشحن</span>
                    <div class="savings-deal-title">${escapeHtml(d.product.name)}</div>
                  </div>
                </div>
                <div class="savings-deal-prices tabular-nums">
                  <div>
                    <span class="savings-price-label">الأرخص (${escapeHtml(d.low.retailer)})</span>
                    <strong class="savings-price-low">${currencyFmt.format(d.lowP)}</strong>
                  </div>
                  <div style="text-align:left">
                    <span class="savings-price-label">الأعلى (${escapeHtml(d.high.retailer)})</span>
                    <span class="savings-price-high">${currencyFmt.format(d.highP)}</span>
                  </div>
                </div>
                ${
                  d.hasWarrantyDifference
                    ? `<div class="savings-deal-note">⚠️ قد يختلف الضمان بين المتجرين (${escapeHtml(d.warrantyLabels.join(' / '))}) — راجع التفاصيل قبل الشراء</div>`
                    : isIntl
                      ? '<div class="savings-deal-note">⚠️ نسخة بضمان دولي — تحقق من ضريبة الهاتف قبل الشراء</div>'
                      : ''
                }
              </a>
            `;
          })
          .join('')}
      </div>
    </section>
    `
        : ''
    }

    <!-- Primary Above-the-Fold Visual Showcase: Live Multi-Store Photo Product Cards -->
    <section aria-labelledby="home-top-comparisons-heading" style="margin-bottom:1.5rem">
      <div class="home-section-header" style="margin-top:0.25rem">
        <div>
          <h2 id="home-top-comparisons-heading" class="home-section-title">أقوى المقارنات المتاحة الآن</h2>
          <span class="home-section-meta">آخر رصد فعلي: ${escapeHtml(latestTimeLabel)} · منتجات بصور من المتاجر مع بيان حداثة كل عرض ومصدره</span>
        </div>
        <button type="button" id="home-spotlight-latest-btn" class="btn-outline" style="min-height:44px;font-size:0.84rem">
          كل المنتجات (${latestProducts.length})
        </button>
      </div>
      <div id="home-top-comparisons-grid" class="products-grid">${topShowcaseCards.length ? '' : '<p class="muted-note">لا توجد حاليًا مقارنة مؤكدة بين متجرين خلال آخر ٤٨ ساعة. يمكنك تصفح الكتالوج وقراءة الأسعار المرجعية مع تاريخ رصدها.</p>'}</div>
    </section>

    ${buildQuickBudgetPresetsHtml()}

    <!-- 7 Comprehensive Categories Grid -->
    ${
      cfg.showCategoriesGrid !== false
        ? `
    <div class="home-section-header">
      <h2 class="home-section-title">تصفح حسب التصنيف المتخصص</h2>
      <span class="home-section-meta tabular-nums">${CATEGORIES.length} تصنيفات رئيسية · ${latestProducts.length} منتجًا ونسخة</span>
    </div>

    <div class="category-cards-grid">
      ${categoryCards
        .map(
          c => `
        <article class="category-card">
          <div>
            <div class="meta-line tabular-nums">${escapeHtml(c.kicker)}</div>
            <h3 class="category-card-title"><a href="${appPath(`/category/${escapeHtml(c.slug)}`)}" style="color:inherit;text-decoration:none">${escapeHtml(c.title)}</a></h3>
            <p class="category-card-desc">${escapeHtml(c.desc)}</p>
          </div>

          <ul class="category-preview-list">
            ${
              c.preview.length > 0
                ? c.preview
                    .map(p => {
                      const vKey = p.variantKey || p.id || p.name;
                      const low = getLowestAvailableCashPrice(p);
                      const archived = low === null ? getLastKnownArchivedPrice(p) : null;
                      const { directOffers } = splitProductOffers(p);
                      const topOffer = currentOffers(directOffers)[0];
                      const topHref = topOffer ? getSafeOutboundHref(topOffer.url) : null;
                      return `
                      <li class="category-preview-item">
                        ${renderMiniProductThumbHtml(p)}
                        <a href="${productPath(vKey)}" class="category-preview-link" title="مقارنة أسعار ${escapeHtml(p.name)}">${escapeHtml(p.name)}</a>
                        <div class="category-preview-price-box">
                          <span class="tabular-nums" style="font-weight:700;color:${low !== null ? 'var(--accent-primary)' : 'var(--status-warn)'};white-space:nowrap">
                            ${low !== null ? currencyFmt.format(low) : archived !== null ? `${currencyFmt.format(archived)} (قديم)` : 'تحقق بالمتجر'}
                          </span>
                          ${
                            topHref
                              ? `<a href="${escapeHtml(topHref)}" target="_blank" rel="${getOutboundRel(topHref)}" data-outbound-retailer="${escapeHtml(topOffer.retailer)}" data-offer-type="direct" data-product-category="${escapeHtml(p.category || '')}" class="btn-xs btn-xs-primary" style="text-decoration:none;font-size:0.75rem;padding:0.18rem 0.55rem" title="شراء من متجر ${escapeHtml(topOffer.retailer)} مباشرة">شراء ↗</a>`
                              : ''
                          }
                        </div>
                      </li>
                    `;
                    })
                    .join('')
                : `<li class="category-preview-item" style="color:var(--text-muted)">لا توجد عروض متاحة حاليًا في هذا القسم</li>`
            }
          </ul>

          <div style="display:flex;gap:0.5rem;align-items:center">
            <button type="button" class="btn-primary open-category-card-btn" data-card-key="${escapeHtml(c.key)}" style="flex:1">
              ${escapeHtml(c.ctaLabel)}
            </button>
            <a href="${appPath(`/category/${escapeHtml(c.slug)}`)}" class="btn-outline" title="صفحة قسم ${escapeHtml(c.title)}">القسم</a>
          </div>
        </article>
      `
        )
        .join('')}
    </div>

    ${
      topBrands.length > 0
        ? `
    <section class="form-card" aria-labelledby="top-brands-heading">
      <div class="home-section-header" style="margin:0 0 0.75rem">
        <h2 id="top-brands-heading" class="home-section-title">أشهر الماركات في السوق المصري</h2>
        <span class="home-section-meta">تصفح كل ماركة بأسعارها النقدية المحدثة</span>
      </div>
      <div class="ssr-seo-hub-bar">
        ${topBrands
          .map(
            ([brand, count]) =>
              `<a href="${appPath(`/brand/${escapeHtml(buildBrandSlug(brand))}`)}" class="ssr-seo-hub-link">${escapeHtml(brand)} <span class="tabular-nums" style="margin-inline-start:0.35rem;color:var(--text-muted)">(${count})</span></a>`
          )
          .join('')}
      </div>
    </section>
    `
        : ''
    }
    `
        : ''
    }

    ${buildAmazonLiveCategoriesHubHtml()}

    ${buildToolsGuidesStripHtml()}

    <!-- Latest Updated Highlights Grid -->
    ${
      cfg.showLatestGrid !== false
        ? `
    <div class="home-section-header">
      <h2 class="home-section-title">أحدث المنتجات المحدثة</h2>
      <span class="home-section-meta">أحدث 6 منتجات تم التحقق من أسعارها النقدية</span>
    </div>
    <div id="home-latest-grid" class="products-grid"></div>
    `
        : ''
    }

    <div class="load-more-wrap">
      <button type="button" id="home-view-all-latest-btn" class="btn-primary">عرض كل المنتجات المحدثة (${latestProducts.length})</button>
      <button type="button" id="home-view-all-products-btn" class="btn-secondary">تصفح كل المنتجات (${latestProducts.length})</button>
    </div>

    <!-- Priority 4: Returning Visitor / Recently Viewed Hub (placed lower on homepage) -->
    <section id="returning-visitor-hub" class="returning-visitor-hub hidden" aria-label="المنتجات التي شاهدتها مؤخرًا ومتابعتك"></section>
  `;

  const topGrid = wrapper.querySelector('#home-top-comparisons-grid');
  const latestGrid = wrapper.querySelector('#home-latest-grid');
  if (topGrid) {
    setTimeout(() => {
      const frag = document.createDocumentFragment();
      for (const product of topShowcaseCards) {
        frag.appendChild(createProductCardElement(product));
      }
      topGrid.appendChild(frag);
    }, 0);
  }
  if (latestGrid) {
    setTimeout(() => {
      const frag = document.createDocumentFragment();
      for (const product of latestHighlightCards) {
        frag.appendChild(createProductCardElement(product));
      }
      latestGrid.appendChild(frag);
    }, 16);
  }

  for (const dealLink of wrapper.querySelectorAll('[data-savings-deal="true"]')) {
    dealLink.addEventListener('click', () => {
      trackPriceHubEvent('savings_deal_click', {
        product_name: dealLink.dataset.dealName || '',
        savings_egp: Number(dealLink.dataset.dealSavings || 0),
        category: dealLink.dataset.dealCat || ''
      });
    });
  }

  bindDecisionEngineWidget(wrapper, container);
  bindQuickBudgetPresets(wrapper, container);

  for (const btn of wrapper.querySelectorAll('.open-category-card-btn')) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.cardKey;
      resetCatalogSubFilters({ keepCategory: false });
      state.browseMode = 'results';
      state.filters.category = key;
      state.budgetAssistantCategory = key;
      renderCatalogView(container, false);
      container.querySelector('#results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const spotlightLatestBtn = wrapper.querySelector('#home-spotlight-latest-btn');
  if (spotlightLatestBtn) {
    spotlightLatestBtn.addEventListener('click', () => {
      state.browseMode = 'results';
      state.activePresetId = null;
      state.filters.keywords = null;
      state.filters.category = 'all';
      state.filters.sort = 'latest';
      state.visibleLimit = 24;
      renderCatalogView(container, false);
      container.querySelector('#results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const viewAllLatestBtn = wrapper.querySelector('#home-view-all-latest-btn');
  if (viewAllLatestBtn) {
    viewAllLatestBtn.addEventListener('click', () => {
      state.browseMode = 'results';
      state.activePresetId = null;
      state.filters.keywords = null;
      state.filters.category = 'all';
      state.filters.sort = 'latest';
      state.visibleLimit = 24;
      renderCatalogView(container, false);
      container.querySelector('#results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const viewAllProductsBtn = wrapper.querySelector('#home-view-all-products-btn');
  if (viewAllProductsBtn) {
    viewAllProductsBtn.addEventListener('click', () => {
      state.browseMode = 'results';
      state.activePresetId = null;
      state.filters.keywords = null;
      state.filters.category = 'all';
      state.filters.sort = 'price_asc';
      state.visibleLimit = 24;
      renderCatalogView(container, false);
      container.querySelector('#results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  resultsEl.replaceChildren(wrapper);
  renderReturningVisitorHub(container);
}

function renderResultsList(container, prefiltered = null) {
  const statusEl = container.querySelector('#status');
  const resultsEl = container.querySelector('#results');
  if (!statusEl || !resultsEl) return;

  if (state.isLoading) {
    statusEl.textContent = 'جاري تحميل الأسعار والتحقق من الكتالوج…';
    resultsEl.innerHTML = `<div class="state-box"><p>يرجى الانتظار بينما نقرأ الكتالوج…</p></div>`;
    return;
  }

  if (state.catalogError) {
    statusEl.textContent = 'تعذّر تحميل الأسعار.';
    resultsEl.innerHTML = `
      <div class="state-box">
        <h2 class="state-err">تعذّر تحميل ملف الأسعار</h2>
        <p>حدث خطأ أثناء قراءة الكتالوج (${escapeHtml(state.catalogError)}).</p>
        <button type="button" id="retry-load-btn" class="btn-primary">إعادة المحاولة</button>
      </div>
    `;
    const retryBtn = resultsEl.querySelector('#retry-load-btn');
    if (retryBtn) retryBtn.addEventListener('click', () => loadInitialData());
    return;
  }

  if (state.catalog.length === 0) {
    statusEl.textContent = 'لا توجد عروض منشورة حاليًا.';
    resultsEl.innerHTML = `
      <div class="state-box">
        <h2>الكتالوج المنشور للإنتاج فارغ حاليًا (بانتظار نشر عروض موثقة)</h2>
        <p>
          التزامًا بسياسة البيانات الحقيقية في PriceHub Egypt، يُترك كتالوج الإنتاج فارغًا طالما لم يتم اعتماد ونشر عروض حقيقية موثقة من التجار المدعوين أو مشرفي السوق.
          يمكنك اختبار تجربة البحث والمقارنة وفصل السعات عبر تشغيل وضع المعاينة ببيانات الاختبار، أو الدخول لبوابة إدارة السوق والتجار.
        </p>
        <div style="display:flex;justify-content:center;gap:0.75rem;flex-wrap:wrap">
          <button type="button" id="empty-load-fixture-btn" class="btn-primary">تشغيل وضع المعاينة ببيانات الاختبار</button>
          <a href="#/admin" class="btn-secondary">فتح لوحة إدارة السوق والدعوات</a>
          <a href="#/add-store" class="btn-outline">تنزيل قوالب CSV للتجار</a>
        </div>
      </div>
    `;
    const loadFixBtn = resultsEl.querySelector('#empty-load-fixture-btn');
    if (loadFixBtn) loadFixBtn.addEventListener('click', () => switchCatalogSource('test-fixture'));
    return;
  }

  const backBtn = container.querySelector('#back-to-categories-btn');
  const hasAnyActiveFilter = hasAnyActiveCatalogFilter();
  if (state.browseMode === 'overview' && !hasAnyActiveFilter && !state.routeWasPhones) {
    if (backBtn) backBtn.classList.add('hidden');
    renderHomepageOverview(container, statusEl, resultsEl);
    return;
  }
  if (backBtn) backBtn.classList.remove('hidden');

  const matches = prefiltered || getFilteredProducts();

  if (matches.length === 0) {
    const minN = state.filters.minPrice !== '' ? Number(state.filters.minPrice) : null;
    const maxN = state.filters.maxPrice !== '' ? Number(state.filters.maxPrice) : null;
    const isInvertedRange = minN !== null && maxN !== null && Number.isFinite(minN) && Number.isFinite(maxN) && minN > maxN;

    statusEl.textContent = 'لا توجد نتائج تطابق الفلاتر المحددة.';
    resultsEl.innerHTML = `
      <div class="state-box">
        <h2>لا توجد نتائج مطابقة</h2>
        <p>${
          isInvertedRange
            ? 'الحد الأدنى للسعر أكبر من الحد الأعلى؛ يرجى تعديل نطاق السعر (من - إلى).'
            : 'جرب تغيير كلمة البحث أو نطاق السعر أو إعادة ضبط فلاتر السعة والعلامة التجارية.'
        }</p>
        <button type="button" id="reset-filters-btn" class="btn-secondary">إعادة ضبط الفلاتر والعودة للرئيسية</button>
      </div>
    `;
    const resetBtn = resultsEl.querySelector('#reset-filters-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        resetCatalogBrowseState();
        renderCurrentRoute();
      });
    }
    return;
  }

  const hasMin = state.filters.minPrice !== '' && Number.isFinite(Number(state.filters.minPrice));
  const hasMax = state.filters.maxPrice !== '' && Number.isFinite(Number(state.filters.maxPrice));
  const priceLabelParts = [];
  if (hasMin) priceLabelParts.push(`من ${currencyFmt.format(Number(state.filters.minPrice))}`);
  if (hasMax) priceLabelParts.push(`إلى ${currencyFmt.format(Number(state.filters.maxPrice))}`);

  const visibleCount = Math.min(matches.length, state.visibleLimit);
  const catObj = CATEGORIES.find(c => c.id === state.filters.category);
  const scopeLabel = catObj
    ? catObj.nameAr
    : state.filters.sort === 'latest'
      ? 'الأحدث تحديثًا'
      : 'كل المنتجات';

  statusEl.textContent =
    priceLabelParts.length > 0
      ? `${scopeLabel}: عرض ${visibleCount} من أصل ${matches.length} (${priceLabelParts.join(' ')})`
      : `${scopeLabel}: عرض ${visibleCount} من أصل ${matches.length}`;

  const fragment = document.createDocumentFragment();

  const activePreset = state.activePresetId
    ? QUICK_BUDGET_PRESETS.find(p => p.id === state.activePresetId)
    : null;
  if (activePreset) {
    const presetBanner = document.createElement('div');
    presetBanner.className = 'active-preset-banner';
    const amazonPresetUrl = buildAmazonEgyptSearchUrl(activePreset.amazonQuery, {
      amazonEgTag: getActiveAmazonEgTag() || ''
    });
    presetBanner.innerHTML = `
      <div>
        <strong style="color:#78350f">مساعد الميزانية: ${escapeHtml(activePreset.labelAr)}</strong>
        <div style="font-size:0.82rem;color:#78350f;margin-top:0.15rem">${escapeHtml(activePreset.shortDescAr)} · <span class="tabular-nums">${matches.length}</span> منتج مطابق في الكتالوج المرجعي</div>
      </div>
      <div class="active-preset-banner-actions">
        <a href="${escapeHtml(amazonPresetUrl)}" target="_blank" rel="noopener noreferrer sponsored" data-outbound-retailer="Amazon Egypt" data-offer-type="budget_preset_amazon" data-product-category="${escapeHtml(activePreset.category || 'all')}" class="btn-amazon-live">
          تحقق من السعر على أمازون ↗
        </a>
        <button type="button" id="clear-budget-preset-btn" class="btn-outline" style="min-height:44px;font-size:0.84rem">إلغاء الفلتر</button>
      </div>
    `;
    const clearPresetBtn = presetBanner.querySelector('#clear-budget-preset-btn');
    if (clearPresetBtn) {
      clearPresetBtn.addEventListener('click', () => {
        resetCatalogSubFilters({ keepCategory: true });
        renderCatalogView(container, false);
      });
    }
    fragment.appendChild(presetBanner);
  }

  const grid = document.createElement('div');
  grid.className = 'products-grid';

  for (const product of matches.slice(0, state.visibleLimit)) {
    grid.appendChild(createProductCardElement(product));
  }
  fragment.appendChild(grid);

  if (matches.length > state.visibleLimit) {
    const remaining = matches.length - state.visibleLimit;
    const moreWrap = document.createElement('div');
    moreWrap.className = 'load-more-wrap';
    moreWrap.innerHTML = `
      <button type="button" id="load-more-results-btn" class="btn-secondary">
        عرض المزيد (${remaining} متبقي)
      </button>
    `;
    const moreBtn = moreWrap.querySelector('#load-more-results-btn');
    if (moreBtn) {
      moreBtn.addEventListener('click', () => {
        state.visibleLimit += 24;
        renderResultsList(container, matches);
      });
    }
    fragment.appendChild(moreWrap);
  }

  resultsEl.replaceChildren(fragment);
}

/**
 * Render Invite Claim Page (#/invite/:token)
 */
async function renderInviteClaimView(container, rawToken) {
  const token = decodeURIComponent(rawToken || '').trim();
  setDocumentMeta('قبول دعوة الانضمام | PriceHub Egypt', 'انضم كمشرف سوق أو تاجر معتمد في PriceHub Egypt عبر دعوتك الخاصة.', '/invite', { noindex: true });
  await ensureFirebaseInitializedForPrivilegedRoute();

  container.innerHTML = `
    <div class="state-box">
      <p>جاري التحقق من بيانات الدعوة (<code>${escapeHtml(token)}</code>)…</p>
    </div>
  `;

  if (!token) {
    container.innerHTML = `
      <div class="state-box">
        <h2 class="state-err">رابط الدعوة غير مكتمل</h2>
        <p>يرجى التأكد من نسخ رابط الدعوة بالكامل من مشرف المنصة.</p>
        <a href="#/" class="btn-primary">العودة للرئيسية</a>
      </div>
    `;
    return;
  }

  if (!state.authUser) {
    container.innerHTML = `
      <section class="hero-section" style="max-width:680px;margin:2rem auto">
        <div class="hero-kicker">نظام التسجيل بالدعوات الخاصة · PriceHub Egypt</div>
        <h1 class="hero-title">تمت دعوتك للانضمام إلى PriceHub Egypt</h1>
        <p class="hero-subtitle">
          رمز الدعوة: <strong class="tabular-nums">${escapeHtml(token)}</strong><br>
          للقبول وتفعيل صلاحياتك (مشرف سوق أو تاجر معتمد)، يرجى تسجيل الدخول باستخدام حساب Google المطابق للبريد الإلكتروني الذي أُرسلت إليه الدعوة.
        </p>
        ${renderGoogleSignInButtonHtml('invite-google-login-btn', 'تسجيل الدخول بحساب Google للمتابعة')}
        <div id="invite-claim-error" style="margin-top:1rem"></div>
      </section>
    `;
    const loginBtn = container.querySelector('#invite-google-login-btn');
    const errBox = container.querySelector('#invite-claim-error');
    if (loginBtn) {
      loginBtn.addEventListener('click', async () => {
        try {
          loginBtn.disabled = true;
          const { user, profile } = await signInWithGoogle();
          state.authUser = user;
          state.userProfile = profile;
          renderInviteClaimView(container, token);
        } catch (err) {
          loginBtn.disabled = false;
          errBox.innerHTML = `<p class="state-err">${escapeHtml(err.message)}</p>`;
        }
      });
    }
    return;
  }

  // Signed in: inspect the invitation document
  let invite = null;
  let fetchError = null;
  try {
    invite = await getInvitationByToken(token);
  } catch (err) {
    fetchError = err.message;
  }

  if (fetchError || !invite) {
    container.innerHTML = `
      <section class="form-card" style="max-width:680px;margin:2rem auto">
        <h2 class="state-err" style="margin-top:0">تعذّر الوصول إلى هذه الدعوة</h2>
        <p>
          تأكد من أنك مسجل الدخول بنفس البريد الإلكتروني المدعو (أنت مسجل حاليًا بحساب: <strong>${escapeHtml(state.authUser.email)}</strong>)، أو أن رمز الدعوة لم يتم إلغاؤه.
        </p>
        <div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-top:1rem">
          <button type="button" id="invite-switch-account-btn" class="btn-secondary">تبديل حساب Google</button>
          <a href="#/" class="btn-outline">العودة للرئيسية</a>
        </div>
      </section>
    `;
    const switchBtn = container.querySelector('#invite-switch-account-btn');
    if (switchBtn) {
      switchBtn.addEventListener('click', async () => {
        await signOutUser();
        renderInviteClaimView(container, token);
      });
    }
    return;
  }

  const roleLabel = invite.role === 'market_admin' ? 'مشرف سوق (Market Admin)' : 'تاجر معتمد (Merchant)';

  container.innerHTML = `
    <section class="form-card" style="max-width:680px;margin:2rem auto">
      <div class="meta-line">
        <span>حالة الدعوة: <strong class="${invite.status === 'pending' ? 'state-ok' : 'state-warn'}">${escapeHtml(invite.status)}</strong></span>
        <span aria-hidden="true">·</span>
        <span class="tabular-nums">${escapeHtml(invite.token)}</span>
      </div>
      <h1 style="margin:0.5rem 0 1rem">تأكيد قبول الدعوة</h1>
      <ul style="line-height:1.9;color:var(--text-secondary)">
        <li>البريد المدعو: <strong class="tabular-nums">${escapeHtml(invite.email)}</strong></li>
        <li>الدور الممنوح: <strong>${roleLabel}</strong></li>
        ${invite.role === 'merchant' ? `<li>المتجر المرتبط: <strong>${escapeHtml(invite.merchantName || invite.merchantId)}</strong> (<code>${escapeHtml(invite.merchantId)}</code>)</li>` : ''}
        <li>صلاحية النشر المباشر للكتالوج: <strong>${invite.canPublishDirectly ? 'مفعّلة (نشر فوري)' : 'مراجعة المشرف أولًا'}</strong></li>
      </ul>

      ${
        invite.status === 'pending'
          ? `<button type="button" id="confirm-claim-invite-btn" class="btn-primary" style="margin-top:1rem">قبول الدعوة وتفعيل الحساب الآن</button>`
          : `<p class="state-ok" style="margin-top:1rem">تم قبول هذه الدعوة مسبقًا.</p>
             <a href="${invite.role === 'market_admin' ? '#/admin' : '#/merchant'}" class="btn-primary">الانتقال إلى لوحة التحكم</a>`
      }
      <div id="claim-feedback" style="margin-top:1rem"></div>
    </section>
  `;

  const claimBtn = container.querySelector('#confirm-claim-invite-btn');
  const feedbackEl = container.querySelector('#claim-feedback');
  if (claimBtn) {
    claimBtn.addEventListener('click', async () => {
      try {
        claimBtn.disabled = true;
        claimBtn.textContent = 'جاري تفعيل الصلاحيات...';
        const profile = await claimInvitationByToken(token);
        state.userProfile = profile;
        updateHeaderPrimaryCta();
        window.location.assign(appPath(invite.role === 'market_admin' ? '/admin' : '/merchant'));
      } catch (err) {
        claimBtn.disabled = false;
        claimBtn.textContent = 'قبول الدعوة وتفعيل الحساب الآن';
        feedbackEl.innerHTML = `<p class="state-err">${escapeHtml(err.message)}</p>`;
      }
    });
  }
}

/**
 * Render Merchant Self-Service Dashboard (#/merchant)
 */
async function renderMerchantPortalView(container) {
  setDocumentMeta('بوابة التاجر المعتمد', 'إدارة بيانات متجرك وفروعك وتحديث عروض الأسعار النقدية بالجنيه المصري.', '/merchant', { noindex: true });
  await ensureFirebaseInitializedForPrivilegedRoute();

  if (!state.authUser) {
    container.innerHTML = `
      <div class="state-box">
        <h2>تسجيل دخول التجار المدعوين</h2>
        <p>يرجى تسجيل الدخول بحساب Google الذي قبلت به دعوة التاجر للوصول إلى لوحة متجرك.</p>
        ${renderGoogleSignInButtonHtml('merchant-login-btn', 'تسجيل الدخول بحساب Google')}
      </div>
    `;
    const btn = container.querySelector('#merchant-login-btn');
    if (btn) {
      btn.addEventListener('click', async () => {
        const { user, profile } = await signInWithGoogle();
        state.authUser = user;
        state.userProfile = profile;
        updateHeaderPrimaryCta();
        renderCurrentRoute();
      });
    }
    return;
  }

  if (isReadOnlyOfflineSession()) {
    container.innerHTML = `
      <div class="state-box">
        <h2 class="state-warn">وضع القراءة فقط الآمن (تعذّر التحقق من الصلاحيات عبر خادم Firestore)</h2>
        <p>
          الحساب المتصل: <strong class="tabular-nums">${escapeHtml(state.authUser.email)}</strong>.<br>
          تم إيقاف جميع أدوات تعديل المتجر وإرسال العروض مؤقتًا لأنه لا يمكن منح صلاحيات كتابة بدون تحقق مباشر من وثيقة الصلاحيات على خادم Firestore (بسبب نفاد حصة القراءة اليومية أو انقطاع الاتصال).
        </p>
        <div style="display:flex;justify-content:center;gap:0.75rem;flex-wrap:wrap">
          <a href="${appPath(`/`)}" class="btn-primary">تصفح الكتالوج العام (قراءة فقط)</a>
          <button type="button" id="merchant-ro-logout" class="btn-outline">تسجيل الخروج</button>
        </div>
      </div>
    `;
    const roOut = container.querySelector('#merchant-ro-logout');
    if (roOut) roOut.addEventListener('click', () => signOutUser());
    return;
  }

  if (!isUserMerchant() && !isUserAdmin()) {
    container.innerHTML = `
      <div class="state-box">
        <h2 class="state-warn">هذا الحساب غير مسجل كتاجر معتمد أو تم إيقاف الصلاحية</h2>
        <p>
          أنت مسجل الدخول بحساب <strong>${escapeHtml(state.authUser.email)}</strong>.
          يتم تفعيل حسابات التجار ومشرفي السوق في PriceHub Egypt <strong>بدعوة خاصة موثقة من الخادم فقط</strong> عبر البريد الرسمي:
          <strong class="tabular-nums">إدارة المنصة</strong>
        </p>
        <div style="display:flex;justify-content:center;gap:0.75rem;flex-wrap:wrap">
          <a href="${STORE_SIGNUP}" class="btn-primary">✉️ طلب دعوة عبر (إدارة المنصة)</a>
          <a href="#/add-store" class="btn-secondary">صفحة تسجيل المتاجر</a>
          <button type="button" id="merchant-unauth-logout" class="btn-outline">تسجيل الخروج</button>
        </div>
      </div>
    `;
    const outBtn = container.querySelector('#merchant-unauth-logout');
    if (outBtn) outBtn.addEventListener('click', () => signOutUser());
    return;
  }

  const assignedMerchantId = state.userProfile?.merchantId || 'b-tech';
  const currentMerchant =
    state.merchants.find(m => m.id === assignedMerchantId) ||
    upgradeMerchantRecord({
      id: assignedMerchantId,
      name: state.userProfile?.merchantName || assignedMerchantId,
      category: 'phones',
      status: 'active',
      priceSource: 'merchant_portal'
    });

  const canDirect = Boolean(state.userProfile?.canPublishDirectly || isUserAdmin());
  let mySubmissions = [];
  try {
    mySubmissions = await listOfferSubmissions(isUserAdmin());
  } catch {
    mySubmissions = [];
  }

  container.innerHTML = `
    <section class="hero-section">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem">
        <div>
          <div class="hero-kicker">
            <span>بوابة التاجر المعتمد</span>
            <span aria-hidden="true">·</span>
            <span>الحساب: <strong>${escapeHtml(state.authUser.email)}</strong></span>
            <span aria-hidden="true">·</span>
            <span class="${canDirect ? 'state-ok' : 'state-warn'}">${canDirect ? 'صلاحية نشر مباشر للكتالوج الحقيقي' : 'نشر بعد مراجعة مشرف السوق'}</span>
          </div>
          <h1 class="hero-title" style="margin-bottom:0.25rem">لوحة إدارة متجر: ${escapeHtml(currentMerchant.name)}</h1>
          <p style="margin:0;color:var(--text-secondary);font-size:0.9rem">المعرّف الثابت: <code>${escapeHtml(currentMerchant.id)}</code></p>
        </div>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap">
          ${isUserAdmin() ? `<a href="#/admin" class="btn-secondary">لوحة مشرف السوق</a>` : ''}
          <button type="button" id="merchant-logout-btn" class="btn-outline">تسجيل الخروج</button>
        </div>
      </div>
    </section>

    <!-- 1. Edit Store Profile, Branches & Governorates -->
    <div class="form-card">
      <h2 style="margin-top:0;font-size:1.15rem">1. بيانات المتجر والمحافظات المخدومة</h2>
      <div class="filters-bar" style="margin-bottom:1rem">
        <div class="filter-group">
          <label class="filter-label">اسم المتجر (إنجليزي/رسمي)</label>
          <input id="m-prof-name" type="text" class="filter-select" value="${escapeHtml(currentMerchant.name)}">
        </div>
        <div class="filter-group">
          <label class="filter-label">الاسم بالعربية</label>
          <input id="m-prof-name-ar" type="text" class="filter-select" value="${escapeHtml(currentMerchant.nameAr || currentMerchant.name)}">
        </div>
        <div class="filter-group">
          <label class="filter-label">الموقع الإلكتروني أو رابط الصفحة</label>
          <input id="m-prof-web" type="url" class="filter-select" value="${escapeHtml(currentMerchant.website || '')}" placeholder="https://example.eg">
        </div>
        <div class="filter-group">
          <label class="filter-label">المحافظات المخدومة (افصل بـ |)</label>
          <input id="m-prof-govs" type="text" class="filter-select" value="${escapeHtml((currentMerchant.governorates || ['كل المحافظات']).join(' | '))}">
        </div>
      </div>
      <button type="button" id="save-merchant-profile-btn" class="btn-primary">حفظ تحديثات بيانات المتجر</button>
      <span id="m-prof-feedback" style="margin-right:1rem;font-size:0.88rem"></span>
    </div>

    <!-- 2. Submit Single Product Offer -->
    <div class="form-card">
      <h2 style="margin-top:0;font-size:1.15rem">2. إضافة أو تحديث عرض منتج بالجنيه المصري (Cash EGP)</h2>
      <div class="filters-bar" style="margin-bottom:1rem">
        <div class="filter-group">
          <label class="filter-label">الفئة</label>
          <select id="m-off-cat" class="filter-select">
            ${CATEGORIES.map(c => `<option value="${c.id}">${escapeHtml(c.nameAr)}</option>`).join('')}
          </select>
        </div>
        <div class="filter-group">
          <label class="filter-label">العلامة التجارية (Brand)</label>
          <input id="m-off-brand" type="text" class="filter-select" placeholder="Samsung / Apple / Xiaomi">
        </div>
        <div class="filter-group">
          <label class="filter-label">الموديل (Model)</label>
          <input id="m-off-model" type="text" class="filter-select" placeholder="Galaxy A55 5G">
        </div>
        <div class="filter-group">
          <label class="filter-label">سعة التخزين (للموبايلات)</label>
          <input id="m-off-storage" type="text" class="filter-select" placeholder="256GB أو 128GB">
        </div>
        <div class="filter-group">
          <label class="filter-label">الرام (RAM)</label>
          <input id="m-off-ram" type="text" class="filter-select" placeholder="8GB">
        </div>
        <div class="filter-group">
          <label class="filter-label">السعر النقدي الكاش (ج.م)</label>
          <input id="m-off-price" type="number" min="1" class="filter-select" placeholder="21650">
        </div>
        <div class="filter-group">
          <label class="filter-label">تكلفة الشحن (ج.م)</label>
          <input id="m-off-ship" type="number" min="0" class="filter-select" value="0">
        </div>
        <div class="filter-group">
          <label class="filter-label">حالة التوفر</label>
          <select id="m-off-avail" class="filter-select">
            <option value="in_stock">متوفر (In Stock)</option>
            <option value="out_of_stock">غير متوفر (نفد المخزون)</option>
            <option value="price_unavailable">السعر غير متاح</option>
          </select>
        </div>
      </div>
      <div class="filters-bar" style="margin-bottom:1rem">
        <div class="filter-group" style="grid-column: span 2">
          <label class="filter-label">اسم العرض الكامل لدى المتجر</label>
          <input id="m-off-title" type="text" class="filter-select" placeholder="Samsung Galaxy A55 5G 256GB 8GB RAM Awesome Navy">
        </div>
        <div class="filter-group" style="grid-column: span 2">
          <label class="filter-label">رابط العرض المباشر (يجب أن يبدأ بـ https://)</label>
          <input id="m-off-url" type="url" class="filter-select" placeholder="https://...">
        </div>
      </div>

      <div style="display:flex;gap:0.75rem;flex-wrap:wrap">
        <button type="button" id="m-submit-for-approval-btn" class="btn-secondary">إرسال لمراجعة مشرف السوق</button>
        ${
          canDirect
            ? `<button type="button" id="m-publish-direct-btn" class="btn-primary">نشر مباشر في الكتالوج العام الآن</button>`
            : ''
        }
      </div>
      <div id="m-off-feedback" style="margin-top:0.75rem"></div>
    </div>

    <!-- 3. Upload CSV or JSON Batch -->
    <div class="form-card">
      <h2 style="margin-top:0;font-size:1.15rem">3. رفع دفعة عروض (CSV أو JSON)</h2>
      <p style="font-size:0.88rem;color:var(--text-secondary);margin-top:0">
        الصق محتوى ملف CSV أو JSON الخاص بمتجرك ليتم التحقق من كل صف وتوحيد السعات تلقائيًا.
      </p>
      <textarea id="m-batch-textarea" class="code-textarea" placeholder="الصق محتوى CSV أو JSON هنا..."></textarea>
      <div style="display:flex;gap:0.75rem;margin-top:0.75rem;flex-wrap:wrap">
        <button type="button" id="m-batch-load-sample" class="btn-outline">تعبئة قالب CSV قياسي</button>
        <button type="button" id="m-batch-submit-review" class="btn-secondary">إرسال الدفعة لمراجعة المشرف</button>
        ${canDirect ? `<button type="button" id="m-batch-publish-direct" class="btn-primary">نشر الدفعة مباشرة في الكتالوج</button>` : ''}
      </div>
      <div id="m-batch-feedback" style="margin-top:0.75rem"></div>
    </div>

    <!-- 4. My Submitted Offers Status -->
    <div class="form-card">
      <h2 style="margin-top:0;font-size:1.15rem">4. سجل العروض المرسلة (${mySubmissions.length})</h2>
      ${
        mySubmissions.length === 0
          ? '<p style="color:var(--text-muted)">لم تقم بإرسال عروض للمراجعة بعد.</p>'
          : `
        <div class="table-container" style="margin-bottom:0">
          <table class="data-table">
            <thead>
              <tr>
                <th>المنتج</th>
                <th>السعة</th>
                <th>السعر النقدي</th>
                <th>الحالة</th>
                <th>ملاحظات المراجعة</th>
              </tr>
            </thead>
            <tbody>
              ${mySubmissions
                .map(
                  s => `
                <tr>
                  <td><strong>${escapeHtml(s.title)}</strong></td>
                  <td class="tabular-nums">${escapeHtml(s.storage || '—')}</td>
                  <td class="tabular-nums">${currencyFmt.format(s.cashPrice)}</td>
                  <td><span class="${s.status === 'approved' ? 'state-ok' : s.status === 'rejected' ? 'state-err' : 'state-warn'}">${escapeHtml(s.status)}</span></td>
                  <td>${escapeHtml(s.reviewNote || '—')}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `
      }
    </div>
  `;

  const logoutBtn = container.querySelector('#merchant-logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', () => signOutUser());

  const saveProfBtn = container.querySelector('#save-merchant-profile-btn');
  const profFeedback = container.querySelector('#m-prof-feedback');
  if (saveProfBtn) {
    saveProfBtn.addEventListener('click', async () => {
      try {
        saveProfBtn.disabled = true;
        await saveFirestoreMerchant({
          id: currentMerchant.id,
          name: container.querySelector('#m-prof-name').value.trim(),
          nameAr: container.querySelector('#m-prof-name-ar').value.trim(),
          category: currentMerchant.category || 'phones',
          website: container.querySelector('#m-prof-web').value.trim(),
          governoratesText: container.querySelector('#m-prof-govs').value.trim(),
          merchantType: currentMerchant.merchantType || 'retail_chain',
          status: currentMerchant.status || 'active',
          priceSource: 'merchant_portal',
          ownerUid: state.authUser.uid
        });
        const liveM = await fetchLiveFirestoreMerchants();
        state.merchants = mergeStaticAndLiveMerchants(state.merchants, liveM);
        state.coverage = computeCoverageReport(state.merchants);
        profFeedback.className = 'state-ok';
        profFeedback.textContent = 'تم حفظ بيانات المتجر بنجاح ✓';
      } catch (err) {
        profFeedback.className = 'state-err';
        profFeedback.textContent = `خطأ: ${err.message}`;
      } finally {
        saveProfBtn.disabled = false;
      }
    });
  }

  const collectSingleOffer = () => ({
    merchantId: currentMerchant.id,
    retailer: currentMerchant.name,
    category: container.querySelector('#m-off-cat').value,
    brand: container.querySelector('#m-off-brand').value.trim(),
    model: container.querySelector('#m-off-model').value.trim(),
    storage: container.querySelector('#m-off-storage').value.trim(),
    ram: container.querySelector('#m-off-ram').value.trim(),
    cashPrice: Number(container.querySelector('#m-off-price').value),
    shippingCost: Number(container.querySelector('#m-off-ship').value || 0),
    availability: container.querySelector('#m-off-avail').value,
    title: container.querySelector('#m-off-title').value.trim(),
    url: container.querySelector('#m-off-url').value.trim(),
    region: (currentMerchant.governorates || ['كل المحافظات']).join(' | '),
    checkedAt: new Date().toISOString()
  });

  const offFeedback = container.querySelector('#m-off-feedback');
  const subApproveBtn = container.querySelector('#m-submit-for-approval-btn');
  if (subApproveBtn) {
    subApproveBtn.addEventListener('click', async () => {
      try {
        const raw = collectSingleOffer();
        await submitOfferForApproval(raw);
        offFeedback.innerHTML = `<p class="state-ok">تم إرسال العرض لمراجعة مشرف السوق بنجاح ✓</p>`;
        renderMerchantPortalView(container);
      } catch (err) {
        offFeedback.innerHTML = `<p class="state-err">خطأ: ${escapeHtml(err.message)}</p>`;
      }
    });
  }

  const pubDirectBtn = container.querySelector('#m-publish-direct-btn');
  if (pubDirectBtn) {
    pubDirectBtn.addEventListener('click', async () => {
      try {
        const raw = collectSingleOffer();
        const res = ingestOffersBatch({
          existingCatalog: state.catalog,
          rawOffers: [raw]
        });
        if (res.report.acceptedRows === 0) {
          const reason = res.report.errors[0]?.errors?.join(' ، ') || 'بيانات العرض غير مكتملة أو السعة مفقودة';
          throw new Error(reason);
        }
        const merchantVariants = res.catalog
          .map(v => ({
            ...v,
            offers: (v.offers || []).filter(o => o.merchantId === currentMerchant.id)
          }))
          .filter(v => v.offers.length > 0);
        await publishMerchantOffersToFirestore(merchantVariants);
        state.liveFirestoreCatalog = await fetchLiveFirestoreCatalogVariants();
        state.catalog = mergeStaticAndLiveCatalog(state.staticCatalog, state.liveFirestoreCatalog);
        offFeedback.innerHTML = `<p class="state-ok">تم نشر العرض المعزول لمتجرك مباشرة في الكتالوج العام بنجاح ✓</p>`;
      } catch (err) {
        offFeedback.innerHTML = `<p class="state-err">فشل النشر: ${escapeHtml(err.message)}</p>`;
      }
    });
  }

  const batchTextarea = container.querySelector('#m-batch-textarea');
  const batchFeedback = container.querySelector('#m-batch-feedback');
  const sampleBatchBtn = container.querySelector('#m-batch-load-sample');
  if (sampleBatchBtn) {
    sampleBatchBtn.addEventListener('click', async () => {
      const r = await fetch(appPath('/templates/merchant-offers-template.csv'));
      batchTextarea.value = await r.text();
    });
  }

  const parseBatchInput = () => {
    const txt = batchTextarea.value.trim();
    if (!txt) throw new Error('الرجاء لصق محتوى CSV أو JSON أولًا');
    if (txt.startsWith('[') || txt.startsWith('{')) {
      const p = JSON.parse(txt);
      return Array.isArray(p) ? p : p.offers || [];
    }
    return parseCsv(txt);
  };

  const batchSubBtn = container.querySelector('#m-batch-submit-review');
  if (batchSubBtn) {
    batchSubBtn.addEventListener('click', async () => {
      try {
        const rows = parseBatchInput();
        let count = 0;
        for (const r of rows) {
          await submitOfferForApproval({
            ...r,
            merchantId: currentMerchant.id,
            retailer: currentMerchant.name
          });
          count++;
        }
        batchFeedback.innerHTML = `<p class="state-ok">تم إرسال ${count} عروض لمراجعة المشرف بنجاح ✓</p>`;
        renderMerchantPortalView(container);
      } catch (err) {
        batchFeedback.innerHTML = `<p class="state-err">خطأ: ${escapeHtml(err.message)}</p>`;
      }
    });
  }

  const batchDirectBtn = container.querySelector('#m-batch-publish-direct');
  if (batchDirectBtn) {
    batchDirectBtn.addEventListener('click', async () => {
      try {
        const rows = parseBatchInput().map(r => ({
          ...r,
          merchantId: currentMerchant.id,
          retailer: currentMerchant.name
        }));
        const res = ingestOffersBatch({
          existingCatalog: state.catalog,
          rawOffers: rows
        });
        if (res.report.acceptedRows === 0) {
          throw new Error('لم يتم قبول أي صف صالح للنشر');
        }
        const merchantVariants = res.catalog
          .map(v => ({
            ...v,
            offers: (v.offers || []).filter(o => o.merchantId === currentMerchant.id)
          }))
          .filter(v => v.offers.length > 0);
        await publishMerchantOffersToFirestore(merchantVariants);
        state.liveFirestoreCatalog = await fetchLiveFirestoreCatalogVariants();
        state.catalog = mergeStaticAndLiveCatalog(state.staticCatalog, state.liveFirestoreCatalog);
        batchFeedback.innerHTML = `<p class="state-ok">تم نشر ${res.report.acceptedRows} عروض لمتجرك في /merchant_offers بنجاح ✓</p>`;
      } catch (err) {
        batchFeedback.innerHTML = `<p class="state-err">خطأ: ${escapeHtml(err.message)}</p>`;
      }
    });
  }
}

/**
 * Render Market Admin & Super Admin Governance Dashboard (#/admin)
 */
async function renderAdminDashboardView(container) {
  setDocumentMeta('لوحة إدارة السوق والدعوات | PriceHub Egypt', 'إدارة دعوات المشرفين والتجار، ومراجعة العروض، وتحديث سجل التجار والكتالوج.', '/admin', { noindex: true });
  await ensureFirebaseInitializedForPrivilegedRoute();

  if (!state.authUser) {
    container.innerHTML = `
      <section class="hero-section" style="max-width:680px;margin:2rem auto;text-align:center">
        <div class="hero-kicker">نظام الإدارة والصلاحيات بالدعوات · PriceHub Egypt</div>
        <h1 class="hero-title">بوابة مشرفي السوق والتجار المعتمدين</h1>
        <p class="hero-subtitle" style="margin-inline:auto">
          سجّل الدخول بحسابك المدعو (مصادقة هوية Google فقط).<br>
          <span style="font-size:0.88rem">لطلب دعوة انضمام جديدة: <a href="${STORE_SIGNUP}" class="tabular-nums" style="color:var(--accent-primary);font-weight:700">إدارة المنصة</a></span>
        </p>
        <div style="display:flex;justify-content:center;gap:0.75rem;flex-wrap:wrap;align-items:center">
          ${renderGoogleSignInButtonHtml('admin-google-login-btn', 'تسجيل الدخول بحساب Google')}
        </div>
        <div id="admin-login-err" style="margin-top:1rem"></div>
      </section>
    `;
    const loginBtn = container.querySelector('#admin-google-login-btn');
    const errEl = container.querySelector('#admin-login-err');

    if (loginBtn) {
      loginBtn.addEventListener('click', async () => {
        try {
          loginBtn.disabled = true;
          const { user, profile } = await signInWithGoogle();
          state.authUser = user;
          state.userProfile = profile;
          updateHeaderPrimaryCta();
          renderCurrentRoute();
        } catch (err) {
          loginBtn.disabled = false;
          errEl.innerHTML = `<p class="state-err">${escapeHtml(err.message)}</p>`;
        }
      });
    }
    return;
  }

  // P0 Security Gate: If Firestore could not verify the user profile (e.g., Spark daily quota exhausted or offline),
  // render a strictly Read-Only Offline Interface with ZERO privileged write actions or local privilege escalation.
  if (isReadOnlyOfflineSession()) {
    const fsMetrics = getFirestoreReadMetrics();
    let staticDirectOffers = 0;
    for (const p of state.catalog) {
      staticDirectOffers += splitProductOffers(p).directOffers.length;
    }
    container.innerHTML = `
      <section class="hero-section">
        <div class="admin-identity-bar">
          <span class="state-warn">وضع القراءة فقط الآمن (Read-Only Offline Mode — غير مصرح بالكتابة)</span>
          <span aria-hidden="true">·</span>
          <span class="tabular-nums">${escapeHtml(state.authUser.email)}</span>
        </div>
        <h1 class="hero-title" style="margin-bottom:0.4rem">واجهة القراءة فقط الآمنة أثناء نفاد حصة Firestore أو توقف الاتصال</h1>
        <p style="margin:0;color:var(--text-secondary);font-size:0.92rem;line-height:1.7">
          تعذّر التحقق المباشر من وثيقة الصلاحيات (<code>/users/${escapeHtml(state.authUser.uid)}</code>) على خادم Firestore.
          التزامًا بمعايير الأمان (Zero Client-Side Privilege Fallback)، <strong>تم تعطيل جميع عمليات الإدارة والكتابة وتعديل الصلاحيات</strong>، ويُعرض أدناه ملخص الكتالوج الثابت للقراءة فقط.
        </p>
        <div class="admin-note-bar" style="margin-top:0.85rem;border-color:rgba(245,158,11,0.45);background:rgba(245,158,11,0.1);color:#fbbf24">
          <span>
            ⚠️ حالة قاطع الحماية: ${fsMetrics.quotaExhausted ? 'حصة القراءة اليومية (50,000 قراءة/يوم) مستنفدة مؤقتًا' : 'خادم Firestore غير متاح'} ·
            يمكنك مراجعة عداد الاستخدام الفعلي في
            <a href="https://console.firebase.google.com/project/gen-lang-client-0497072430/firestore/databases/ai-studio-pricehubegypt-a03b7433-ff4b-474b-9bdc-0d4291d35f0c/data?openUpgradeDialog=true" target="_blank" rel="noopener noreferrer" style="color:#38bdf8;text-decoration:underline;font-weight:700">Firebase Console</a>.
          </span>
        </div>
        <div class="admin-kpi-grid" style="margin-top:1rem">
          <div class="admin-kpi-card">
            <span class="admin-kpi-label">منتجات الكتالوج الثابت (CDN)</span>
            <span class="admin-kpi-num tabular-nums">${state.catalog.length}</span>
            <span class="admin-kpi-sub">${staticDirectOffers} عرض شراء مباشر موثق</span>
          </div>
          <div class="admin-kpi-card">
            <span class="admin-kpi-label">سجل التجار الثابت (CDN)</span>
            <span class="admin-kpi-num tabular-nums">${state.merchants.length}</span>
            <span class="admin-kpi-sub">وضع قراءة فقط (0 قراءات Firestore للزوار)</span>
          </div>
        </div>
        <div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-top:1.25rem">
          <a href="${appPath(`/`)}" class="btn-primary">العودة للكتالوج العام</a>
          <a href="${appPath(`/coverage`)}" class="btn-secondary">تقرير التغطية الثابت</a>
          <button type="button" id="ro-admin-logout-btn" class="btn-outline">تسجيل الخروج</button>
        </div>
      </section>
    `;
    const roLogout = container.querySelector('#ro-admin-logout-btn');
    if (roLogout) roLogout.addEventListener('click', () => signOutUser());
    return;
  }

  // If the user is a server-verified active Merchant (not an Admin), route them cleanly to their Merchant Portal
  if (isUserMerchant() && !isUserAdmin()) {
    window.location.assign(appPath('/merchant'));
    return;
  }

  if (!isUserAdmin()) {
    const accessReason = getAccessState().reason;
    container.innerHTML = `
      <div class="state-box">
        <h2 class="state-warn">الوصول مقيد بمشرفي السوق المعتمدين من الخادم فقط</h2>
        <p>
          الحساب الحالي (<strong>${escapeHtml(state.authUser.email)}</strong>) لا يملك صلاحية مشرف نشطة على خادم Firestore
          (رمز الحالة: <code>${escapeHtml(accessReason)}</code>).
          إذا تلقيت رابط دعوة خاصًا (<code>#/invite/INV_...</code>) يرجى فتح الرابط لقبول الدعوة، أو تواصل عبر البريد الإلكتروني:
          <strong class="tabular-nums">إدارة المنصة</strong>
        </p>
        <div style="display:flex;justify-content:center;gap:0.75rem;flex-wrap:wrap">
          <a href="${STORE_SIGNUP}" class="btn-primary">✉️ طلب دعوة (إدارة المنصة)</a>
          <button type="button" id="unauth-logout-btn" class="btn-secondary">تسجيل الخروج وتبديل الحساب</button>
          <a href="#/" class="btn-outline">العودة للرئيسية</a>
        </div>
      </div>
    `;
    const outBtn = container.querySelector('#unauth-logout-btn');
    if (outBtn) outBtn.addEventListener('click', () => signOutUser());
    return;
  }

  // Phase 3 — Optimize Administration: Explicit On-Demand Bounded Loading per Active Tab (No 7-query full scan on routine load)
  try {
    if (state.adminTab === 'invites') {
      const [invites, users] = await Promise.all([
        listAllInvitations({ maxDocs: 50 }),
        listAllUsers({ maxDocs: 50 })
      ]);
      state.adminInvitesList = invites;
      state.adminUsersList = users;
    } else if (state.adminTab === 'submissions') {
      state.offerSubmissionsList = await listOfferSubmissions(true, { maxDocs: 50 });
    } else if (state.adminTab === 'merchants') {
      const liveMerchants = await fetchLiveFirestoreMerchants({ maxDocs: 100 });
      if (Array.isArray(liveMerchants) && liveMerchants.length > 0) {
        state.merchants = mergeStaticAndLiveMerchants(state.merchants, liveMerchants);
        state.coverage = computeCoverageReport(state.merchants);
      }
    } else if (state.adminTab === 'catalog') {
      const liveCatalog = await fetchLiveFirestoreCatalogVariants({ maxDocs: 100 });
      if (Array.isArray(liveCatalog) && liveCatalog.length > 0) {
        state.liveFirestoreCatalog = liveCatalog;
        state.catalog = mergeStaticAndLiveCatalog(state.staticCatalog, liveCatalog);
      }
    } else if (state.adminTab === 'homepage') {
      const homeSettings = await fetchSiteSettings('homepage');
      if (homeSettings) {
        state.homepageConfig = { ...state.homepageConfig, ...homeSettings };
      }
    } else if (state.adminTab === 'social') {
      state.socialPostsList = await listSocialPosts({ maxDocs: 50 });
    }
  } catch (err) {
    console.warn('Admin on-demand tab fetch warning:', err);
  }

  const pendingSubmissions = state.offerSubmissionsList.filter(s => s.status === 'pending');
  let verifiedDirectOffersCount = 0;
  let searchShortcutsCount = 0;
  for (const p of state.catalog) {
    const sp = splitProductOffers(p);
    verifiedDirectOffersCount += sp.directOffers.length;
    searchShortcutsCount += sp.searchShortcuts.length;
  }
  const activeMerchantsCount = state.merchants.filter(m => m.status === 'active').length;
  const pendingInvitesCount = state.adminInvitesList.filter(i => i.status === 'pending').length;
  const activeUsersCount = state.adminUsersList.filter(u => u.status === 'active').length;
  const fsMetrics = getFirestoreReadMetrics();

  container.innerHTML = `
    <section class="hero-section">
      <div class="admin-shell-top">
        <div>
          <div class="admin-identity-bar">
            <span class="state-ok">${escapeHtml(state.userProfile?.role === 'super_admin' ? 'المشرف العام (موثق من الخادم)' : 'مشرف سوق معتمد (موثق من الخادم)')}</span>
            <span aria-hidden="true">·</span>
            <span class="tabular-nums">${escapeHtml(state.authUser.email)}</span>
            <span aria-hidden="true">·</span>
            <span>النطاق: <strong class="tabular-nums">ossama-hashim.cv/apps/pricehub/</strong></span>
          </div>
          <h1 class="hero-title" style="margin-bottom:0.35rem">لوحة إدارة السوق، الدعوات، والتسويق الاجتماعي</h1>
          <p style="margin:0;color:var(--text-secondary);font-size:0.92rem">
            إدارة مركزية للدعوات والصلاحيات، مراجعة عروض التجار، مراقبة صحة المصادر وتقدير قراءات Firestore، تخصيص الرئيسية، ومركز التسويق الاجتماعي.
          </p>
        </div>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap">
          <a href="${appPath(`/coverage`)}" class="btn-outline">تقرير التغطية</a>
          <a href="${appPath(`/merchant`)}" class="btn-secondary">معاينة بوابة التاجر</a>
          <button type="button" id="admin-signout-btn" class="btn-outline">تسجيل الخروج</button>
        </div>
      </div>

      <div class="admin-note-bar">
        <span>
          <strong>عدادات العميل الاسترشادية لـ Firestore (الجلسة الحالية — ليست فوترة Firebase Console الفعلية):</strong>
          استدعاءات SDK: <strong class="tabular-nums">${fsMetrics.sdkCalls}</strong> ·
          طلبات الشبكة: <strong class="tabular-nums">${fsMetrics.networkRequests}</strong> ·
          المستندات المسترجعة: <strong class="tabular-nums">${fsMetrics.documentsReturned}</strong> ·
          تقدير قراءات الوثائق (شامل الحد الأدنى 1): <strong class="tabular-nums">${fsMetrics.estimatedClientDocumentReads}</strong> ·
          تقدير قراءات قواعد الأمان: <strong class="tabular-nums">${fsMetrics.estimatedRuleLookupReads}</strong> ·
          إجمالي التقدير الاسترشادي: <strong class="tabular-nums">${fsMetrics.estimatedTotalBillableReads}</strong> ·
          ضربات الكاش المحلي (15 د): <strong class="tabular-nums">${fsMetrics.cacheHits}</strong>
        </span>
      </div>
      ${fsMetrics.quotaExhausted ? `
      <div class="admin-note-bar" style="margin-top:0.5rem;border-color:rgba(245,158,11,0.45);background:rgba(245,158,11,0.1);color:#fbbf24">
        <span>
          ⚠️ <strong>تنبيه حصة Firestore Spark اليومية (50,000 قراءة/يوم):</strong>
          تم رصد تجاوز حصة القراءة اليومية لقاعدة البيانات وتفعيل قاطع الحماية المحلي (Circuit Breaker). يمكنك مراجعة الاستخدام الفعلي المبلّغ من Google Cloud/Firebase عبر
          <a href="https://console.firebase.google.com/project/gen-lang-client-0497072430/firestore/databases/ai-studio-pricehubegypt-a03b7433-ff4b-474b-9bdc-0d4291d35f0c/data?openUpgradeDialog=true" target="_blank" rel="noopener noreferrer" style="color:#38bdf8;text-decoration:underline;font-weight:700">لوحة Firebase Console</a>.
        </span>
      </div>
      ` : ''}

      <!-- Admin Navigation Tabs -->
      <div class="admin-tabs-bar" role="tablist" aria-label="أقسام لوحة الإدارة">
        <button type="button" role="tab" aria-selected="${state.adminTab === 'invites' ? 'true' : 'false'}" class="cat-tab ${state.adminTab === 'invites' ? 'active' : ''}" data-admintab="invites">
          1. الدعوات والصلاحيات (${state.adminInvitesList.length})
        </button>
        <button type="button" role="tab" aria-selected="${state.adminTab === 'submissions' ? 'true' : 'false'}" class="cat-tab ${state.adminTab === 'submissions' ? 'active' : ''}" data-admintab="submissions">
          2. مراجعة العروض (${pendingSubmissions.length})
        </button>
        <button type="button" role="tab" aria-selected="${state.adminTab === 'merchants' ? 'true' : 'false'}" class="cat-tab ${state.adminTab === 'merchants' ? 'active' : ''}" data-admintab="merchants">
          3. التجار وصحة المصادر (${state.merchants.length})
        </button>
        <button type="button" role="tab" aria-selected="${state.adminTab === 'catalog' ? 'true' : 'false'}" class="cat-tab ${state.adminTab === 'catalog' ? 'active' : ''}" data-admintab="catalog">
          4. الكتالوج والصيانة (${state.catalog.length})
        </button>
        <button type="button" role="tab" aria-selected="${state.adminTab === 'homepage' ? 'true' : 'false'}" class="cat-tab ${state.adminTab === 'homepage' ? 'active' : ''}" data-admintab="homepage">
          5. أقسام الصفحة الرئيسية
        </button>
        <button type="button" role="tab" aria-selected="${state.adminTab === 'social' ? 'true' : 'false'}" class="cat-tab ${state.adminTab === 'social' ? 'active' : ''}" data-admintab="social">
          6. مركز التسويق الاجتماعي (${state.socialPostsList.length})
        </button>
      </div>
    </section>

    <div class="admin-kpi-grid" aria-label="ملخص مؤشرات الإدارة">
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">العروض المباشرة الموثقة</span>
        <span class="admin-kpi-num state-ok tabular-nums">${verifiedDirectOffersCount}</span>
        <span class="admin-kpi-sub">${state.catalog.length} منتج · ${searchShortcutsCount} رابط بحث منفصل</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">حالة مصادر المتاجر</span>
        <span class="admin-kpi-num state-ok tabular-nums">${activeMerchantsCount} / ${state.merchants.length}</span>
        <span class="admin-kpi-sub">متاجر مفعّلة بمصدر أسعار متحقق منه</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">طلبات العروض المعلقة</span>
        <span class="admin-kpi-num ${pendingSubmissions.length > 0 ? 'state-warn' : ''} tabular-nums">${pendingSubmissions.length}</span>
        <span class="admin-kpi-sub">إجمالي المرسلات: ${state.offerSubmissionsList.length}</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">الدعوات والحسابات النشطة</span>
        <span class="admin-kpi-num tabular-nums">${activeUsersCount}</span>
        <span class="admin-kpi-sub">${pendingInvitesCount} دعوة بانتظار القبول</span>
      </div>
    </div>

    <div id="admin-tab-viewport"></div>
  `;

  const signoutBtn = container.querySelector('#admin-signout-btn');
  if (signoutBtn) signoutBtn.addEventListener('click', () => signOutUser());

  for (const tabBtn of container.querySelectorAll('[data-admintab]')) {
    tabBtn.addEventListener('click', () => {
      state.adminTab = tabBtn.dataset.admintab;
      renderAdminDashboardView(container);
    });
  }

  const tabViewport = container.querySelector('#admin-tab-viewport');
  if (state.adminTab === 'invites') {
    renderAdminInvitesTab(tabViewport);
  } else if (state.adminTab === 'submissions') {
    renderAdminSubmissionsTab(tabViewport);
  } else if (state.adminTab === 'merchants') {
    renderAdminMerchantsTab(tabViewport);
  } else if (state.adminTab === 'homepage') {
    renderAdminHomepageTab(tabViewport);
  } else if (state.adminTab === 'social') {
    renderAdminSocialCenterTab(tabViewport);
  } else {
    renderAdminCatalogTab(tabViewport);
  }
}

function translateInviteStatus(st) {
  if (st === 'accepted') return { label: 'تم القبول', cls: 'state-ok' };
  if (st === 'revoked') return { label: 'ملغاة', cls: 'state-err' };
  return { label: 'بانتظار القبول', cls: 'state-warn' };
}

function renderAdminInvitesTab(viewport) {
  viewport.innerHTML = `
    <div class="form-card">
      <div class="admin-section-header">
        <div>
          <h2>إصدار دعوة جديدة (بدعوة خاصة فقط)</h2>
          <p style="font-size:0.86rem;color:var(--text-secondary);margin:0.25rem 0 0">
            يُنشأ رابط دعوة ذري مرتبط ببريد Google المحدد، ويُمنع إعادة استخدامه بعد القبول.
          </p>
        </div>
      </div>

      <div class="admin-form-grid">
        <div class="filter-group">
          <label class="filter-label" for="inv-email">البريد الإلكتروني للمدعو (Google)</label>
          <input id="inv-email" type="email" class="filter-select" placeholder="merchant@example.com">
        </div>
        <div class="filter-group">
          <label class="filter-label" for="inv-role">الدور والصلاحية</label>
          <select id="inv-role" class="filter-select">
            <option value="merchant">تاجر معتمد (Merchant)</option>
            <option value="market_admin">مشرف سوق (Market Admin)</option>
          </select>
        </div>
        <div class="filter-group" id="inv-merchant-group">
          <label class="filter-label" for="inv-merchant-select">ربط بمتجر من السجل</label>
          <select id="inv-merchant-select" class="filter-select">
            <option value="__new__">+ إنشاء متجر جديد باسم مخصص...</option>
            ${state.merchants
              .map(m => `<option value="${escapeHtml(m.id)}" data-name="${escapeHtml(m.name)}">${escapeHtml(m.name)} (${escapeHtml(m.id)})</option>`)
              .join('')}
          </select>
        </div>
        <div class="filter-group" id="inv-new-merchant-group">
          <label class="filter-label" for="inv-custom-merchant-name">اسم المتجر الجديد (عند الاختيار أعلاه)</label>
          <input id="inv-custom-merchant-name" type="text" class="filter-select" placeholder="مثال: النور للموبايلات أسيوط">
        </div>
        <div class="filter-group" id="inv-direct-group">
          <label class="filter-label" for="inv-direct-publish">صلاحية نشر العروض</label>
          <select id="inv-direct-publish" class="filter-select">
            <option value="true">نشر مباشر في /merchant_offers</option>
            <option value="false">إرسال للمراجعة أولًا قبل النشر</option>
          </select>
        </div>
      </div>

      <button type="button" id="create-invite-btn" class="btn-primary">إنشاء رابط الدعوة الآن</button>
      <div id="created-invite-box" style="margin-top:1rem"></div>
    </div>

    <div class="form-card">
      <div class="admin-section-header">
        <h2>سجل الدعوات الصادرة (${state.adminInvitesList.length})</h2>
      </div>
      ${
        state.adminInvitesList.length === 0
          ? '<p style="color:var(--text-muted)">لم يتم إصدار دعوات بعد.</p>'
          : `
        <div class="table-container" style="margin-bottom:0">
          <table class="data-table">
            <thead>
              <tr>
                <th>رمز الدعوة</th>
                <th>البريد المدعو</th>
                <th>الدور</th>
                <th>المتجر المرتبط</th>
                <th>النشر المباشر</th>
                <th>الحالة</th>
                <th>مشاركة الرابط</th>
                <th>إجراء</th>
              </tr>
            </thead>
            <tbody>
              ${state.adminInvitesList
                .map(inv => {
                  const prodInviteUrl = `${PREFERRED_HOSTING_DOMAIN}/#/invite/${encodeURIComponent(inv.token)}`;
                  const currentInviteUrl = `${window.location.origin}/#/invite/${encodeURIComponent(inv.token)}`;
                  const invSt = translateInviteStatus(inv.status);
                  return `
                    <tr>
                      <td class="tabular-nums" style="font-size:0.78rem">${escapeHtml(inv.token)}</td>
                      <td class="tabular-nums"><strong>${escapeHtml(inv.email)}</strong></td>
                      <td>${inv.role === 'market_admin' ? 'مشرف سوق' : 'تاجر'}</td>
                      <td>${escapeHtml(inv.merchantName || inv.merchantId || '—')}</td>
                      <td>${inv.canPublishDirectly ? '<span class="state-ok">نعم</span>' : 'بعد المراجعة'}</td>
                      <td><span class="${invSt.cls}">${escapeHtml(invSt.label)}</span></td>
                      <td>
                        <div style="display:flex;gap:0.4rem;flex-wrap:wrap">
                          <button type="button" class="btn-xs copy-inv-btn" data-url="${escapeHtml(currentInviteUrl)}">نسخ المعاينة</button>
                          <button type="button" class="btn-xs copy-inv-btn" data-url="${escapeHtml(prodInviteUrl)}">نسخ الإنتاج</button>
                        </div>
                      </td>
                      <td>
                        <button type="button" class="btn-xs btn-xs-danger revoke-inv-btn" data-token="${escapeHtml(inv.token)}">حذف</button>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `
      }
    </div>

    <div class="form-card">
      <div class="admin-section-header">
        <h2>المستخدمون المسجّلون وإدارة الصلاحيات (${state.adminUsersList.length})</h2>
      </div>
      <div class="table-container" style="margin-bottom:0">
        <table class="data-table">
          <thead>
            <tr>
              <th>الاسم</th>
              <th>البريد الإلكتروني</th>
              <th>الدور</th>
              <th>المتجر</th>
              <th>الحالة</th>
              <th>التحكم بالصلاحية</th>
            </tr>
          </thead>
          <tbody>
            ${state.adminUsersList
              .map(
                u => `
              <tr>
                <td><strong>${escapeHtml(u.displayName)}</strong></td>
                <td class="tabular-nums">${escapeHtml(u.email)}</td>
                <td>${u.role === 'super_admin' ? 'مشرف عام' : u.role === 'market_admin' ? 'مشرف سوق' : 'تاجر'}</td>
                <td>${escapeHtml(u.merchantName || u.merchantId || '—')}</td>
                <td><span class="${u.status === 'active' ? 'state-ok' : 'state-err'}">${u.status === 'active' ? 'نشط' : 'ملغى الصلاحية'}</span></td>
                <td>
                  ${
                    u.role !== 'super_admin'
                      ? `<button type="button" class="btn-xs ${u.status === 'active' ? 'btn-xs-danger' : 'btn-xs-primary'} toggle-user-status-btn" data-uid="${escapeHtml(u.uid)}" data-next="${u.status === 'active' ? 'revoked' : 'active'}">${u.status === 'active' ? 'إلغاء الصلاحية' : 'إعادة التفعيل'}</button>`
                      : '<span style="font-size:0.78rem;color:var(--text-muted)">حماية المشرف العام</span>'
                  }
                </td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const roleSel = viewport.querySelector('#inv-role');
  const merchSel = viewport.querySelector('#inv-merchant-select');
  const merchGroup = viewport.querySelector('#inv-merchant-group');
  const newMerchGroup = viewport.querySelector('#inv-new-merchant-group');
  const directGroup = viewport.querySelector('#inv-direct-group');
  const syncInviteFormVisibility = () => {
    const isMerchant = roleSel?.value === 'merchant';
    if (merchGroup) merchGroup.classList.toggle('hidden', !isMerchant);
    if (directGroup) directGroup.classList.toggle('hidden', !isMerchant);
    if (newMerchGroup) {
      newMerchGroup.classList.toggle('hidden', !isMerchant || merchSel?.value !== '__new__');
    }
  };
  if (roleSel) roleSel.addEventListener('change', syncInviteFormVisibility);
  if (merchSel) merchSel.addEventListener('change', syncInviteFormVisibility);
  syncInviteFormVisibility();

  const createBtn = viewport.querySelector('#create-invite-btn');
  const createdBox = viewport.querySelector('#created-invite-box');
  if (createBtn) {
    createBtn.addEventListener('click', async () => {
      try {
        createBtn.disabled = true;
        const email = viewport.querySelector('#inv-email').value.trim();
        const role = viewport.querySelector('#inv-role').value;
        const selEl = viewport.querySelector('#inv-merchant-select');
        const customName = viewport.querySelector('#inv-custom-merchant-name').value.trim();
        const canPublishDirectly = viewport.querySelector('#inv-direct-publish').value === 'true';

        let merchantId = '';
        let merchantName = '';
        if (role === 'merchant') {
          if (selEl.value === '__new__') {
            if (!customName) throw new Error('يرجى كتابة اسم المتجر الجديد أو اختيار متجر من القائمة');
            merchantId = customName
              .toLowerCase()
              .replace(/[^a-z0-9\u0621-\u064A]+/g, '-')
              .replace(/^-|-$/g, '');
            if (!/^[a-zA-Z0-9_-]+$/.test(merchantId)) {
              merchantId = `store-${Date.now().toString(36)}`;
            }
            merchantName = customName;
            await saveFirestoreMerchant({
              id: merchantId,
              name: merchantName,
              nameAr: merchantName,
              category: 'phones',
              status: 'active',
              priceSource: 'merchant_portal'
            });
          } else {
            merchantId = selEl.value;
            merchantName = selEl.options[selEl.selectedIndex]?.dataset?.name || merchantId;
          }
        }

        const inv = await createInvitationRecord({
          email,
          role,
          merchantId,
          merchantName,
          canPublishDirectly
        });

        const previewLink = `${window.location.origin}/#/invite/${encodeURIComponent(inv.token)}`;
        const prodLink = `${PREFERRED_HOSTING_DOMAIN}/#/invite/${encodeURIComponent(inv.token)}`;

        createdBox.innerHTML = `
          <div style="padding:1rem;background:var(--accent-soft);border:1px solid #a7f3d0;border-radius:var(--radius-md)">
            <strong class="state-ok">تم إنشاء الدعوة بنجاح للبريد (${escapeHtml(inv.email)}):</strong>
            <div style="margin-top:0.5rem;font-size:0.86rem">
              <div>رابط الإنتاج: <code class="tabular-nums">${escapeHtml(prodLink)}</code></div>
              <div style="margin-top:0.25rem">رابط المعاينة: <a href="${escapeHtml(previewLink)}" class="tabular-nums">${escapeHtml(previewLink)}</a></div>
            </div>
          </div>
        `;

        state.adminInvitesList = await listAllInvitations();
        renderAdminInvitesTab(viewport);
      } catch (err) {
        createdBox.innerHTML = `<p class="state-err">خطأ: ${escapeHtml(err.message)}</p>`;
      } finally {
        createBtn.disabled = false;
      }
    });
  }

  for (const copyBtn of viewport.querySelectorAll('.copy-inv-btn')) {
    copyBtn.addEventListener('click', async () => {
      const url = copyBtn.dataset.url;
      try {
        await navigator.clipboard.writeText(url);
        const orig = copyBtn.textContent;
        copyBtn.textContent = 'تم النسخ ✓';
        setTimeout(() => {
          copyBtn.textContent = orig;
        }, 1500);
      } catch {
        // Fallback
      }
    });
  }

  for (const revBtn of viewport.querySelectorAll('.revoke-inv-btn')) {
    revBtn.addEventListener('click', () => {
      const token = revBtn.dataset.token;
      openConfirmationModal({
        title: 'تأكيد إلغاء وحذف الدعوة',
        description: `هل أنت متأكد من إلغاء وحذف رمز الدعوة (${token})؟ لن يتمكن المستلم من استخدام هذا الرابط بعد الحذف.`,
        confirmLabel: 'تأكيد إلغاء الدعوة',
        onConfirm: async () => {
          await revokeInvitation(token);
          state.adminInvitesList = await listAllInvitations();
          renderAdminInvitesTab(viewport);
        }
      });
    });
  }

  for (const uBtn of viewport.querySelectorAll('.toggle-user-status-btn')) {
    uBtn.addEventListener('click', () => {
      const uid = uBtn.dataset.uid;
      const nextStatus = uBtn.dataset.next;
      openConfirmationModal({
        title: nextStatus === 'revoked' ? 'تأكيد إلغاء صلاحية الحساب' : 'تأكيد إعادة تفعيل الحساب',
        description:
          nextStatus === 'revoked'
            ? 'سيتم منع هذا المستخدم فورًا من أي قراءة إدارية أو تعديل أو نشر في قواعد Firestore حتى لو بقيت جلسة تسجيل دخوله مفتوحة.'
            : 'سيتم استعادة صلاحية هذا الحساب داخل /users و /admins.',
        confirmLabel: nextStatus === 'revoked' ? 'إلغاء الصلاحية فورًا' : 'إعادة التفعيل',
        onConfirm: async () => {
          await setUserAccountStatus(uid, nextStatus);
          state.adminUsersList = await listAllUsers();
          renderAdminInvitesTab(viewport);
        }
      });
    });
  }
}

function renderAdminSubmissionsTab(viewport) {
  const allList = state.offerSubmissionsList || [];
  const filteredSubs =
    state.adminSubFilter === 'all' ? allList : allList.filter(s => s.status === state.adminSubFilter);

  viewport.innerHTML = `
    <div class="form-card">
      <div class="admin-section-header">
        <div>
          <h2>طلبات عروض التجار المرسلة للمراجعة (${filteredSubs.length} من ${allList.length})</h2>
          <p style="font-size:0.86rem;color:var(--text-secondary);margin:0.25rem 0 0">
            عند الاعتماد، يُمرر العرض عبر محرك المطابقة ويُحفظ معزولًا في <code>/merchant_offers</code>.
          </p>
        </div>
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap">
          <button type="button" class="btn-xs ${state.adminSubFilter === 'all' ? 'btn-xs-primary' : ''} sub-filter-btn" data-subfilter="all">الكل (${allList.length})</button>
          <button type="button" class="btn-xs ${state.adminSubFilter === 'pending' ? 'btn-xs-primary' : ''} sub-filter-btn" data-subfilter="pending">معلق (${allList.filter(s => s.status === 'pending').length})</button>
          <button type="button" class="btn-xs ${state.adminSubFilter === 'approved' ? 'btn-xs-primary' : ''} sub-filter-btn" data-subfilter="approved">معتمد (${allList.filter(s => s.status === 'approved').length})</button>
          <button type="button" class="btn-xs ${state.adminSubFilter === 'rejected' ? 'btn-xs-primary' : ''} sub-filter-btn" data-subfilter="rejected">مرفوض (${allList.filter(s => s.status === 'rejected').length})</button>
        </div>
      </div>
      ${
        filteredSubs.length === 0
          ? '<p style="color:var(--text-muted)">لا توجد عروض مطابقة لهذا التصنيف حاليًا.</p>'
          : `
        <div class="table-container" style="margin-bottom:0">
          <table class="data-table">
            <thead>
              <tr>
                <th>المتجر</th>
                <th>المنتج والنسخة</th>
                <th>السعة / الرام</th>
                <th>السعر النقدي</th>
                <th>الشحن</th>
                <th>الحالة</th>
                <th>إجراءات المشرف</th>
              </tr>
            </thead>
            <tbody>
              ${filteredSubs
                .map(
                  sub => `
                <tr>
                  <td>
                    <strong>${escapeHtml(sub.retailer)}</strong>
                    <div style="font-size:0.76rem;color:var(--text-muted)">${escapeHtml(sub.submittedByEmail)}</div>
                  </td>
                  <td>
                    <strong>${escapeHtml(sub.title)}</strong>
                    <div style="font-size:0.78rem">${
                      (() => {
                        const subHref = getSafeOutboundHref(sub.url);
                        return subHref
                          ? `<a href="${escapeHtml(subHref)}" target="_blank" rel="${getOutboundRel(subHref)}">اذهب للمتجر ↗</a>`
                          : '';
                      })()
                    }</div>
                  </td>
                  <td class="tabular-nums">${escapeHtml(sub.storage || '—')} / ${escapeHtml(sub.ram || '—')}</td>
                  <td class="tabular-nums" style="font-weight:700">${currencyFmt.format(sub.cashPrice)}</td>
                  <td class="tabular-nums">${sub.shippingCost === 0 ? 'مجاني' : currencyFmt.format(sub.shippingCost || 0)}</td>
                  <td><span class="${sub.status === 'approved' ? 'state-ok' : sub.status === 'rejected' ? 'state-err' : 'state-warn'}">${sub.status === 'approved' ? 'معتمد' : sub.status === 'rejected' ? 'مرفوض' : 'بانتظار المراجعة'}</span></td>
                  <td>
                    ${
                      sub.status === 'pending'
                        ? `<div style="display:flex;gap:0.4rem">
                            <button type="button" class="btn-xs btn-xs-primary approve-sub-btn" data-id="${escapeHtml(sub.submissionId)}">اعتماد ونشر</button>
                            <button type="button" class="btn-xs btn-xs-danger reject-sub-btn" data-id="${escapeHtml(sub.submissionId)}">رفض</button>
                           </div>`
                        : '<span style="font-size:0.8rem;color:var(--text-muted)">تمت المراجعة</span>'
                    }
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `
      }
    </div>
  `;

  for (const fBtn of viewport.querySelectorAll('.sub-filter-btn')) {
    fBtn.addEventListener('click', () => {
      state.adminSubFilter = fBtn.dataset.subfilter;
      renderAdminSubmissionsTab(viewport);
    });
  }

  for (const appBtn of viewport.querySelectorAll('.approve-sub-btn')) {
    appBtn.addEventListener('click', async () => {
      const id = appBtn.dataset.id;
      const sub = allList.find(s => s.submissionId === id);
      if (!sub) return;
      appBtn.disabled = true;
      appBtn.textContent = 'جاري النشر...';
      const ingested = ingestOffersBatch({
        existingCatalog: state.catalog,
        rawOffers: [
          {
            ...sub,
            offerId: sub.submissionId,
            checkedAt: new Date().toISOString()
          }
        ]
      });
      if (ingested.catalog.length > 0) {
        await publishCatalogVariantsToFirestore(ingested.catalog);
      }
      await updateOfferSubmissionStatus(id, 'approved', 'تم الاعتماد والنشر بواسطة مشرف السوق');
      state.liveFirestoreCatalog = await fetchLiveFirestoreCatalogVariants();
      state.catalog = mergeStaticAndLiveCatalog(state.staticCatalog, state.liveFirestoreCatalog);
      state.offerSubmissionsList = await listOfferSubmissions(true);
      renderAdminSubmissionsTab(viewport);
    });
  }

  for (const rejBtn of viewport.querySelectorAll('.reject-sub-btn')) {
    rejBtn.addEventListener('click', async () => {
      const id = rejBtn.dataset.id;
      rejBtn.disabled = true;
      await updateOfferSubmissionStatus(id, 'rejected', 'تم رفض العرض لعدم استيفاء شروط التحقق');
      state.offerSubmissionsList = await listOfferSubmissions(true);
      renderAdminSubmissionsTab(viewport);
    });
  }
}

function renderAdminMerchantsTab(viewport) {
  const q = state.adminMerchantQuery.trim().toLowerCase();
  const filteredMerchants = state.merchants.filter(m => {
    if (state.adminMerchantStatus !== 'all' && m.status !== state.adminMerchantStatus) return false;
    if (state.adminMerchantCat !== 'all' && m.category !== state.adminMerchantCat && !(m.categories || []).includes(state.adminMerchantCat)) {
      return false;
    }
    if (q) {
      const hay = `${m.id} ${m.name} ${m.nameAr} ${m.normalizedDomain || ''} ${m.failureReason || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  viewport.innerHTML = `
    <div class="form-card">
      <div class="admin-section-header">
        <h2>إضافة أو تحديث بيانات تاجر في السجل المفعّل الآن</h2>
      </div>
      <div class="admin-form-grid">
        <div class="filter-group">
          <label class="filter-label" for="adm-m-id">معرّف التاجر (ID)</label>
          <input id="adm-m-id" type="text" class="filter-select" placeholder="al-nour-assiut">
        </div>
        <div class="filter-group">
          <label class="filter-label" for="adm-m-name">اسم المتجر</label>
          <input id="adm-m-name" type="text" class="filter-select" placeholder="النور للموبايلات أسيوط">
        </div>
        <div class="filter-group">
          <label class="filter-label" for="adm-m-cat">الفئة</label>
          <select id="adm-m-cat" class="filter-select">
            ${CATEGORIES.map(c => `<option value="${c.id}">${escapeHtml(c.nameAr)}</option>`).join('')}
          </select>
        </div>
        <div class="filter-group">
          <label class="filter-label" for="adm-m-web">الموقع الإلكتروني (اختياري)</label>
          <input id="adm-m-web" type="url" class="filter-select" placeholder="https://...">
        </div>
        <div class="filter-group">
          <label class="filter-label" for="adm-m-gov">المحافظات (افصل بـ |)</label>
          <input id="adm-m-gov" type="text" class="filter-select" value="كل المحافظات">
        </div>
        <div class="filter-group">
          <label class="filter-label" for="adm-m-status">الحالة</label>
          <select id="adm-m-status" class="filter-select">
            ${Object.values(MERCHANT_STATUSES).map(s => `<option value="${s.id}">${escapeHtml(s.labelAr)}</option>`).join('')}
          </select>
        </div>
      </div>
      <button type="button" id="adm-save-merchant-btn" class="btn-primary">حفظ وتحديث التاجر في السجل المفعّل الآن</button>
      <span id="adm-m-feedback" style="margin-right:1rem;font-size:0.88rem"></span>
    </div>

    <div class="form-card">
      <div class="admin-section-header">
        <h2>إدارة ومراجعة سجل التجار (${filteredMerchants.length} من ${state.merchants.length})</h2>
      </div>

      <div class="admin-toolbar">
        <input id="adm-m-search" type="search" class="filter-select" style="flex:1;min-width:210px" value="${escapeHtml(state.adminMerchantQuery)}" placeholder="ابحث بالاسم أو المعرّف أو النطاق أو سبب التعذر...">
        <select id="adm-m-filter-status" class="filter-select">
          <option value="all" ${state.adminMerchantStatus === 'all' ? 'selected' : ''}>كل الحالات (${state.merchants.length})</option>
          ${Object.values(MERCHANT_STATUSES)
            .map(s => `<option value="${s.id}" ${state.adminMerchantStatus === s.id ? 'selected' : ''}>${escapeHtml(s.labelAr)}</option>`)
            .join('')}
        </select>
        <select id="adm-m-filter-cat" class="filter-select">
          <option value="all" ${state.adminMerchantCat === 'all' ? 'selected' : ''}>كل الفئات</option>
          ${CATEGORIES.map(c => `<option value="${c.id}" ${state.adminMerchantCat === c.id ? 'selected' : ''}>${escapeHtml(c.nameAr)}</option>`).join('')}
        </select>
      </div>

      <div class="table-container" style="margin-bottom:0">
        <table class="data-table">
          <thead>
            <tr>
              <th>المعرّف</th>
              <th>الاسم والنطاق</th>
              <th>الفئة</th>
              <th>الحالة</th>
              <th>حالة المصدر / آخر فحص</th>
              <th>تبديل سريع</th>
            </tr>
          </thead>
          <tbody>
            ${filteredMerchants
              .map(m => {
                const st = MERCHANT_STATUSES[m.status] || MERCHANT_STATUSES.candidate;
                const stCls = m.status === 'active' ? 'state-ok' : m.status === 'paused' ? 'state-err' : 'state-warn';
                return `
                  <tr>
                    <td class="tabular-nums" style="font-size:0.78rem">${escapeHtml(m.id)}</td>
                    <td>
                      <strong>${escapeHtml(m.name)}</strong>
                      <div style="font-size:0.76rem;color:var(--text-muted)">
                        ${
                          (() => {
                            const mHref = getSafeOutboundHref(m.website);
                            return mHref
                              ? `<a href="${escapeHtml(mHref)}" target="_blank" rel="${getOutboundRel(mHref)}">${escapeHtml(m.normalizedDomain || m.website)} ↗</a>`
                              : 'تاجر محلي / بدون موقع مسجّل';
                          })()
                        }
                      </div>
                    </td>
                    <td>${escapeHtml(m.category)}</td>
                    <td><span class="${stCls}">${escapeHtml(st.labelAr)}</span></td>
                    <td style="max-width:280px;font-size:0.8rem">
                      <div>${m.priceSource ? `المصدر: <code>${escapeHtml(m.priceSource)}</code>` : '<span style="color:var(--text-muted)">بدون مصدر مفعّل</span>'}</div>
                      ${m.failureReason ? `<div style="color:var(--text-secondary)">${escapeHtml(m.failureReason)}</div>` : ''}
                      ${m.lastReviewedAt ? `<div class="tabular-nums" style="font-size:0.74rem;color:var(--text-muted)">مراجعة: ${escapeHtml(formatDateAr(m.lastReviewedAt))}</div>` : ''}
                    </td>
                    <td>
                      <button type="button" class="btn-xs quick-activate-m-btn" data-id="${escapeHtml(m.id)}">
                        ${m.status === 'active' ? 'إيقاف التفعيل' : 'تفعيل المصدر'}
                      </button>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const mSearchEl = viewport.querySelector('#adm-m-search');
  if (mSearchEl) {
    mSearchEl.addEventListener('input', e => {
      state.adminMerchantQuery = e.target.value;
      renderAdminMerchantsTab(viewport);
      const nextInp = viewport.querySelector('#adm-m-search');
      if (nextInp) {
        nextInp.focus();
        nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
      }
    });
  }
  const mStatusEl = viewport.querySelector('#adm-m-filter-status');
  if (mStatusEl) {
    mStatusEl.addEventListener('change', e => {
      state.adminMerchantStatus = e.target.value;
      renderAdminMerchantsTab(viewport);
    });
  }
  const mCatEl = viewport.querySelector('#adm-m-filter-cat');
  if (mCatEl) {
    mCatEl.addEventListener('change', e => {
      state.adminMerchantCat = e.target.value;
      renderAdminMerchantsTab(viewport);
    });
  }

  const saveBtn = viewport.querySelector('#adm-save-merchant-btn');
  const fb = viewport.querySelector('#adm-m-feedback');
  if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
      try {
        saveBtn.disabled = true;
        await saveFirestoreMerchant({
          id: viewport.querySelector('#adm-m-id').value.trim(),
          name: viewport.querySelector('#adm-m-name').value.trim(),
          nameAr: viewport.querySelector('#adm-m-name').value.trim(),
          category: viewport.querySelector('#adm-m-cat').value,
          website: viewport.querySelector('#adm-m-web').value.trim(),
          governoratesText: viewport.querySelector('#adm-m-gov').value.trim(),
          status: viewport.querySelector('#adm-m-status').value,
          priceSource: 'verified_admin'
        });
        const liveM = await fetchLiveFirestoreMerchants();
        state.merchants = mergeStaticAndLiveMerchants(state.merchants, liveM);
        state.coverage = computeCoverageReport(state.merchants);
        fb.className = 'state-ok';
        fb.textContent = 'تم حفظ التاجر وتحديث التغطية ✓';
        renderAdminMerchantsTab(viewport);
      } catch (err) {
        fb.className = 'state-err';
        fb.textContent = `خطأ: ${err.message}`;
      } finally {
        saveBtn.disabled = false;
      }
    });
  }

  for (const qBtn of viewport.querySelectorAll('.quick-activate-m-btn')) {
    qBtn.addEventListener('click', async () => {
      const id = qBtn.dataset.id;
      const target = state.merchants.find(m => m.id === id);
      if (!target) return;
      const nextStatus = target.status === 'active' ? 'candidate' : 'active';
      await saveFirestoreMerchant({
        ...target,
        status: nextStatus,
        priceSource: nextStatus === 'active' ? 'verified_feed' : ''
      });
      const liveM = await fetchLiveFirestoreMerchants();
      state.merchants = mergeStaticAndLiveMerchants(state.merchants, liveM);
      state.coverage = computeCoverageReport(state.merchants);
      renderAdminMerchantsTab(viewport);
    });
  }
}

function renderAdminCatalogTab(viewport) {
  let verifiedDirectCount = 0;
  let searchShortcutCount = 0;
  const merchantDirectCounts = {};
  for (const p of state.catalog) {
    const { directOffers, searchShortcuts } = splitProductOffers(p);
    verifiedDirectCount += directOffers.length;
    searchShortcutCount += searchShortcuts.length;
    for (const o of directOffers) {
      const m = o.retailer || o.merchantId || 'unknown';
      merchantDirectCounts[m] = (merchantDirectCounts[m] || 0) + 1;
    }
  }
  const fsMetrics = getFirestoreReadMetrics();

  viewport.innerHTML = `
    <div class="form-card">
      <div class="admin-section-header">
        <div>
          <h2>صحة المصادر وحوكمة قراءات Firestore (Source-Health &amp; Quota Governance)</h2>
          <p style="font-size:0.86rem;color:var(--text-secondary);margin:0.25rem 0 0">
            تم عزل عمليات الحذف والتنظيف عن مسار الزائر العام وحماية حصة Firebase Spark عبر كاش محلي بمدة صلاحية 15 دقيقة.
          </p>
        </div>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap">
          <button type="button" id="admin-purge-nontech-btn" class="btn-secondary" style="min-height:36px;padding:0.3rem 0.75rem;font-size:0.84rem">🧹 تنظيف المنتجات غير التقنية (Admin Purge)</button>
          <button type="button" id="admin-clear-cache-btn" class="btn-outline" style="min-height:36px;padding:0.3rem 0.75rem;font-size:0.84rem">🔄 تفريغ الكاش المحلي وإعادة التحميل</button>
          <button type="button" id="admin-migrate-legacy-btn" class="btn-secondary" style="min-height:36px;padding:0.3rem 0.75rem;font-size:0.84rem">ترحيل عروض catalog_variants القديمة</button>
          <button type="button" id="admin-export-catalog-json" class="btn-outline" style="min-height:36px;padding:0.3rem 0.75rem;font-size:0.84rem">⬇ تنزيل لقطة catalog.json</button>
        </div>
      </div>

      <div class="stats-grid" style="margin-bottom:1rem">
        <div class="stat-item">
          <div class="stat-label">عروض الشراء المباشر الموثقة</div>
          <div class="stat-value state-ok tabular-nums">${verifiedDirectCount}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">روابط بحث المتاجر المنفصلة</div>
          <div class="stat-value state-warn tabular-nums">${searchShortcutCount}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">قراءات شبكة Firestore بالجلسة</div>
          <div class="stat-value tabular-nums">${fsMetrics.networkDocumentsRead}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">قراءات موفرة من الكاش المحلي</div>
          <div class="stat-value state-ok tabular-nums">${fsMetrics.cacheHits}</div>
        </div>
      </div>

      <div style="margin-bottom:1.25rem;padding:0.85rem;background:var(--bg-subtle);border:1px solid var(--border-hairline);border-radius:var(--radius-sm);font-size:0.84rem">
        <strong>توزيع العروض المباشرة الموثقة حسب المتجر:</strong>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.5rem">
          ${Object.entries(merchantDirectCounts)
            .map(([m, cnt]) => `<span class="badge-subtle">${escapeHtml(m)}: <strong class="tabular-nums">${cnt}</strong> عرض مباشر</span>`)
            .join('')}
        </div>
      </div>

      <!-- Cloud Shell & Daily Sync 1-Click Execution Card -->
      <div style="padding:1.25rem;background:linear-gradient(135deg, rgba(239,246,255,0.9) 0%, rgba(236,253,245,0.9) 100%);border:1.5px solid var(--accent-primary);border-radius:var(--radius-md);margin-bottom:1.5rem">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:0.75rem">
          <div>
            <div style="display:inline-flex;align-items:center;gap:0.4rem;background:var(--accent-primary);color:white;padding:0.2rem 0.65rem;border-radius:999px;font-size:0.78rem;font-weight:700;margin-bottom:0.5rem">
              ⚡ تنفيذ مجاني 100% بدون أي كروت دفع وبدون جيت هاب
            </div>
            <h3 style="margin:0 0 0.4rem;font-size:1.15rem;color:var(--text-primary)">
              التحديث اليومي التلقائي لجميع الأسعار والمتاجر (Cloud Shell)
            </h3>
            <p style="font-size:0.88rem;color:var(--text-secondary);margin:0 0 0.85rem;line-height:1.6">
              لتحديث أسعار المتاجر الآن (Amazon, B.Tech, Raya, 2B, Dubai Phone, إلخ) وتوليد الكتالوج ورفعه للاستضافة، انسخ الأمر أدناه وشغله بنقرة واحدة في Google Cloud Shell المجاني:
            </p>
          </div>
          <div>
            <a href="https://shell.cloud.google.com/?show=terminal" target="_blank" rel="noopener noreferrer" class="btn-primary" style="display:inline-flex;align-items:center;gap:0.5rem;font-size:0.88rem;padding:0.55rem 1rem;text-decoration:none" title="فتح Google Cloud Shell في نافذة جديدة">
              <span>🚀 فتح Google Cloud Shell</span>
              <span style="font-size:0.72rem;background:rgba(255,255,255,0.25);padding:0.15rem 0.4rem;border-radius:4px">مجاني 100%</span>
            </a>
          </div>
        </div>

        <div style="background:var(--bg-main);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:0.75rem 1rem;display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap">
          <code id="cs-daily-sync-code" style="font-family:monospace;font-size:0.92rem;color:var(--text-primary);direction:ltr;unicode-bidi:isolate;font-weight:700">cd ~/pricehub-new &amp;&amp; npm run sync:daily</code>
          <button type="button" id="copy-cs-daily-cmd-btn" class="btn-secondary" style="min-height:36px;padding:0.35rem 0.85rem;font-size:0.84rem;display:inline-flex;align-items:center;gap:0.4rem">
            📋 نسخ الأمر بنقرة واحدة
          </button>
        </div>
        <div id="copy-cs-daily-feedback" style="margin-top:0.4rem;font-size:0.82rem"></div>
      </div>

      <div style="padding:1rem;background:var(--accent-soft);border:1px solid #a7f3d0;border-radius:var(--radius-md);margin-bottom:1.25rem">
        <h3 style="margin:0 0 0.35rem;font-size:1.05rem;color:var(--text-primary)">مزامنة ونشر الكتالوج المفعّل الآن في Firestore (مستقل تمامًا عن GitHub)</h3>
        <p style="font-size:0.86rem;color:var(--text-secondary);margin:0 0 0.75rem">
          يمكنك نشر وتحديث جميع المنتجات والعروض مباشرة إلى Firestore ليتحدث الموقع فورًا لجميع الزوار دون الحاجة لإعادة رفع الاستضافة أو الاعتماد على جيت هاب.
        </p>
        <div style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:center;margin-bottom:0.75rem">
          <button type="button" id="sync-internal-catalog-btn" class="btn-primary">
            ⚡ مزامنة ونشر الكتالوج المدمج في Firestore فورًا
          </button>
          <span style="font-size:0.82rem;color:var(--text-muted)">يقرأ ملف <code>/catalog.json</code> المدمج وينشره مباشرة في Firestore</span>
        </div>
        <div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-top:0.5rem">
          <input id="custom-raw-url-input" type="url" class="filter-select" style="flex:1" value="${appPath('/catalog.json')}" placeholder="أو أدخل أي رابط HTTPS لملف catalog.json خارجي...">
          <button type="button" id="fetch-custom-import-btn" class="btn-secondary">جلب ونشر من الرابط</button>
        </div>
        <div id="catalog-import-feedback" style="margin-top:0.5rem"></div>
      </div>

      <div style="display:flex;gap:0.75rem;margin-bottom:0.75rem;flex-wrap:wrap;align-items:center">
        <select id="admin-import-format" class="filter-select" style="width:auto">
          <option value="csv">ملف CSV قياسي</option>
          <option value="json">مصفوفة JSON</option>
          <option value="html">صفحة منتج HTML تحتوي على JSON-LD</option>
        </select>
        <button type="button" id="admin-load-sample-csv" class="btn-secondary" style="min-height:36px;padding:0.3rem 0.75rem;font-size:0.84rem">تعبئة عينة CSV جاهزة</button>
      </div>
      <textarea id="admin-offers-input" class="code-textarea" placeholder="الصق محتوى CSV أو JSON أو HTML هنا..."></textarea>
      <div style="display:flex;gap:0.75rem;margin-top:0.75rem;flex-wrap:wrap">
        <button type="button" id="admin-dryrun-btn" class="btn-secondary">فحص التحقق فقط (Dry Run)</button>
        <button type="button" id="admin-commit-btn" class="btn-primary">اعتماد ونشر في Firestore</button>
      </div>
      <div id="admin-import-feedback" style="margin-top:1rem"></div>
    </div>
  `;

  const inputArea = viewport.querySelector('#admin-offers-input');
  const formatSelect = viewport.querySelector('#admin-import-format');
  const customUrlInput = viewport.querySelector('#custom-raw-url-input');
  const customImportBtn = viewport.querySelector('#fetch-custom-import-btn');
  const syncInternalBtn = viewport.querySelector('#sync-internal-catalog-btn');
  const catalogFeedbackEl = viewport.querySelector('#catalog-import-feedback');
  const feedbackEl = viewport.querySelector('#admin-import-feedback');

  const purgeBtn = viewport.querySelector('#admin-purge-nontech-btn');
  if (purgeBtn) {
    purgeBtn.addEventListener('click', async () => {
      try {
        purgeBtn.disabled = true;
        const res = await purgeNonTechCatalogVariants();
        state.liveFirestoreCatalog = await fetchLiveFirestoreCatalogVariants({ forceRefresh: true });
        state.catalog = mergeStaticAndLiveCatalog(state.staticCatalog, state.liveFirestoreCatalog);
        if (feedbackEl) {
          feedbackEl.innerHTML = `<p class="state-ok">تم تنفيذ التنظيف الإداري بنجاح: حذف ${res.deletedVariants} منتج غير تقني و ${res.deletedOffers} عرض غير تقني ✓</p>`;
        }
      } catch (err) {
        if (feedbackEl) feedbackEl.innerHTML = `<p class="state-err">خطأ: ${escapeHtml(err.message)}</p>`;
      } finally {
        purgeBtn.disabled = false;
      }
    });
  }

  const clearCacheBtn = viewport.querySelector('#admin-clear-cache-btn');
  if (clearCacheBtn) {
    clearCacheBtn.addEventListener('click', async () => {
      invalidateFirestoreLocalCache();
      state.liveFirestoreCatalog = await fetchLiveFirestoreCatalogVariants({ forceRefresh: true });
      state.catalog = mergeStaticAndLiveCatalog(state.staticCatalog, state.liveFirestoreCatalog);
      if (feedbackEl) {
        feedbackEl.innerHTML = `<p class="state-ok">تم تفريغ الكاش المحلي وإعادة التحميل من Firestore بنجاح ✓</p>`;
      }
    });
  }

  const performCatalogSyncFromUrl = async (rawUrl, triggeringBtn) => {
    try {
      if (!rawUrl) throw new Error('يرجى تحديد مسار أو رابط الكتالوج.');
      if (triggeringBtn) triggeringBtn.disabled = true;
      if (syncInternalBtn) syncInternalBtn.disabled = true;
      if (customImportBtn) customImportBtn.disabled = true;

      catalogFeedbackEl.innerHTML = `<p style="margin:0;color:var(--text-secondary)">جاري قراءة الكتالوج والتحقق من التخصص (الهواتف، الإلكترونيات، والتلفزيونات)…</p>`;

      const res = await fetch(appPath(rawUrl), { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`تعذّر جلب الكتالوج (HTTP ${res.status})`);
      }
      const parsed = await res.json();
      const items = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.catalog)
          ? parsed.catalog
          : Array.isArray(parsed?.offers)
            ? parsed.offers
            : null;
      if (!items || items.length === 0) {
        throw new Error('الملف لا يحتوي على قائمة منتجات أو عروض صالحة.');
      }

      const allowedCats = VALID_TECH_CATEGORIES;
      let variantsToPublish = [];
      let offersCount = 0;

      if (items.some(x => Array.isArray(x?.offers))) {
        variantsToPublish = items.filter(
          v => allowedCats.has(resolveCategoryId(v.category || 'phones') || 'phones') && Array.isArray(v.offers) && v.offers.length > 0
        );
        offersCount = variantsToPublish.reduce((acc, v) => acc + v.offers.length, 0);
      } else {
        const filteredRaw = items.filter(o => allowedCats.has(resolveCategoryId(o.category || 'phones') || 'phones'));
        const batchRes = ingestOffersBatch({ existingCatalog: state.catalog, rawOffers: filteredRaw });
        variantsToPublish = batchRes.catalog;
        offersCount = batchRes.report.acceptedRows;
      }

      if (variantsToPublish.length === 0) {
        throw new Error('لم يتم العثور على منتجات تقنية صالحة للنشر داخل الملف.');
      }

      await publishCatalogVariantsToFirestore(variantsToPublish, {
        onProgress: ({ done, total }) => {
          if (done === total || done % 10 === 0 || done === 1) {
            catalogFeedbackEl.innerHTML = `<p style="margin:0;color:var(--text-secondary)">جاري النشر المباشر إلى Firestore: <strong class="tabular-nums">${done} / ${total}</strong> نسخة منتج…</p>`;
          }
        }
      });

      state.liveFirestoreCatalog = await fetchLiveFirestoreCatalogVariants({ forceRefresh: true });
      state.catalog = mergeStaticAndLiveCatalog(state.staticCatalog, state.liveFirestoreCatalog);

      catalogFeedbackEl.innerHTML = `<p class="state-ok" style="margin:0">تم النشر والمزامنة في Firestore بنجاح وبدون أي وسيط: <strong class="tabular-nums">${variantsToPublish.length}</strong> نسخة منتج و<strong class="tabular-nums">${offersCount}</strong> عرضًا متاحًا الآن عبر المتاجر ✓</p>`;
    } catch (err) {
      catalogFeedbackEl.innerHTML = `<p class="state-err" style="margin:0">خطأ في المزامنة: ${escapeHtml(err.message)}</p>`;
    } finally {
      if (triggeringBtn) triggeringBtn.disabled = false;
      if (syncInternalBtn) syncInternalBtn.disabled = false;
      if (customImportBtn) customImportBtn.disabled = false;
    }
  };

  if (syncInternalBtn && catalogFeedbackEl) {
    syncInternalBtn.addEventListener('click', () => {
      performCatalogSyncFromUrl('/catalog.json', syncInternalBtn);
    });
  }

  if (customImportBtn && customUrlInput && catalogFeedbackEl) {
    customImportBtn.addEventListener('click', () => {
      const url = customUrlInput.value.trim();
      performCatalogSyncFromUrl(url, customImportBtn);
    });
  }

  const copyCmdBtn = viewport.querySelector('#copy-cs-daily-cmd-btn');
  const copyFeedback = viewport.querySelector('#copy-cs-daily-feedback');
  if (copyCmdBtn) {
    copyCmdBtn.addEventListener('click', async () => {
      const cmd = 'cd ~/pricehub-new && npm run sync:daily';
      try {
        await navigator.clipboard.writeText(cmd);
        if (copyFeedback) {
          copyFeedback.innerHTML = `<span class="state-ok" style="font-weight:700">✓ تم نسخ الأمر بنجاح إلى الحافظة! الصقه في Cloud Shell واضغط Enter.</span>`;
          setTimeout(() => {
            if (copyFeedback) copyFeedback.innerHTML = '';
          }, 6000);
        }
      } catch {
        const ta = document.createElement('textarea');
        ta.value = cmd;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        if (copyFeedback) {
          copyFeedback.innerHTML = `<span class="state-ok" style="font-weight:700">✓ تم نسخ الأمر بنجاح! الصقه في Cloud Shell واضغط Enter.</span>`;
          setTimeout(() => {
            if (copyFeedback) copyFeedback.innerHTML = '';
          }, 6000);
        }
      }
    });
  }

  const sampleBtn = viewport.querySelector('#admin-load-sample-csv');
  if (sampleBtn) {
    sampleBtn.addEventListener('click', async () => {
      const res = await fetch(appPath('/templates/merchant-offers-template.csv'));
      inputArea.value = await res.text();
      formatSelect.value = 'csv';
    });
  }

  const migrateBtn = viewport.querySelector('#admin-migrate-legacy-btn');
  if (migrateBtn) {
    migrateBtn.addEventListener('click', async () => {
      try {
        migrateBtn.disabled = true;
        const mRes = await migrateLegacyVariantOffersToMerchantOffers();
        state.liveFirestoreCatalog = await fetchLiveFirestoreCatalogVariants({ forceRefresh: true });
        state.catalog = mergeStaticAndLiveCatalog(state.staticCatalog, state.liveFirestoreCatalog);
        if (feedbackEl) {
          feedbackEl.innerHTML = `<p class="state-ok">تم الترحيل بنجاح: ${mRes.migratedVariants} نسخة منتج، ${mRes.migratedOffers} عرض معزول مع الاحتفاظ بسجل الأسعار ✓</p>`;
        }
      } catch (err) {
        if (feedbackEl) feedbackEl.innerHTML = `<p class="state-err">خطأ أثناء الترحيل: ${escapeHtml(err.message)}</p>`;
      } finally {
        migrateBtn.disabled = false;
      }
    });
  }

  const exportBtn = viewport.querySelector('#admin-export-catalog-json');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state.catalog, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'catalog.json';
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  const runBatch = async dryRun => {
    try {
      const content = inputArea.value.trim();
      const format = formatSelect.value;
      if (!content) throw new Error('يرجى لصق بيانات العروض أولًا');

      let rawOffers = [];
      if (format === 'csv') {
        rawOffers = parseCsv(content);
      } else if (format === 'html') {
        const parsed = parseProductHtmlSample(content, { merchantId: 'verified-merchant', retailer: 'متجر موثق' });
        if (!parsed.ok) throw new Error(parsed.reason);
        rawOffers = parsed.offers;
      } else {
        const p = JSON.parse(content);
        rawOffers = Array.isArray(p) ? p : p.offers || [];
      }

      const result = ingestOffersBatch({
        existingCatalog: state.catalog,
        rawOffers
      });

      if (!dryRun && result.report.acceptedRows > 0) {
        await publishCatalogVariantsToFirestore(result.catalog);
        state.liveFirestoreCatalog = await fetchLiveFirestoreCatalogVariants({ forceRefresh: true });
        state.catalog = mergeStaticAndLiveCatalog(state.staticCatalog, state.liveFirestoreCatalog);
      }

      if (feedbackEl) {
        feedbackEl.innerHTML = `
          <div style="padding:1rem;background:var(--bg-subtle);border-radius:var(--radius-sm)">
            <strong>نتيجة ${dryRun ? 'الفحص التجريبي (Dry Run)' : 'النشر الفعلي'}:</strong>
            <span>مقبول: <strong class="state-ok">${result.report.acceptedRows}</strong> · مرفوض: <strong class="state-err">${result.report.rejectedRows}</strong> · مكرر: <strong>${result.report.duplicateRowsInBatch}</strong> · ملتبس: <strong>${result.report.pendingReviewCount}</strong></span>
          </div>
        `;
      }
    } catch (err) {
      if (feedbackEl) feedbackEl.innerHTML = `<p class="state-err">خطأ: ${escapeHtml(err.message)}</p>`;
    }
  };

  const dryBtn = viewport.querySelector('#admin-dryrun-btn');
  if (dryBtn) dryBtn.addEventListener('click', () => runBatch(true));

  const commitBtn = viewport.querySelector('#admin-commit-btn');
  if (commitBtn) commitBtn.addEventListener('click', () => runBatch(false));
}

function renderAdminHomepageTab(viewport) {
  const cfg = state.homepageConfig || {};
  const featuredSet = new Set(Array.isArray(cfg.featuredVariantKeys) ? cfg.featuredVariantKeys : []);

  viewport.innerHTML = `
    <div class="form-card">
      <div class="admin-section-header">
        <div>
          <h2>إدارة أقسام الصفحة الرئيسية ديناميكيًا (<code>/site_settings/homepage</code>)</h2>
          <p style="font-size:0.86rem;color:var(--text-secondary);margin:0.25rem 0 0">
            تحكم في إظهار وإخفاء أقسام الصفحة الرئيسية، شريط التنبيه العلوي، وعنوان قسم أبرز العروض والمنتجات المختارة دون تعديل الكود.
          </p>
        </div>
      </div>

      <div class="admin-form-grid">
        <div class="filter-group">
          <label class="filter-label" for="hp-spotlight-title">عنوان قسم أبرز عروض السوق</label>
          <input id="hp-spotlight-title" type="text" class="filter-select" value="${escapeHtml(cfg.spotlightTitle || 'أحدث عروض السوق المصري المرصودة')}">
        </div>
        <div class="filter-group">
          <label class="filter-label" for="hp-banner-text">شريط إعلان علوي (اتركه فارغًا للإخفاء)</label>
          <input id="hp-banner-text" type="text" class="filter-select" value="${escapeHtml(cfg.announcementBanner || '')}" placeholder="مثال: تحديث يومي لأسعار الكاش في المتاجر المصرية المعتمدة">
        </div>
      </div>

      <div style="display:flex;gap:1.25rem;flex-wrap:wrap;margin:1rem 0;padding:0.85rem;background:var(--bg-subtle);border-radius:var(--radius-sm)">
        <label style="display:inline-flex;align-items:center;gap:0.45rem;font-weight:600;cursor:pointer">
          <input id="hp-show-spotlight" type="checkbox" ${cfg.showSpotlight !== false ? 'checked' : ''}>
          <span>إظهار قسم أحدث عروض السوق المرصودة</span>
        </label>
        <label style="display:inline-flex;align-items:center;gap:0.45rem;font-weight:600;cursor:pointer">
          <input id="hp-show-categories" type="checkbox" ${cfg.showCategoriesGrid !== false ? 'checked' : ''}>
          <span>إظهار بطاقات التصنيفات الثلاثة الرئيسية</span>
        </label>
        <label style="display:inline-flex;align-items:center;gap:0.45rem;font-weight:600;cursor:pointer">
          <input id="hp-show-latest" type="checkbox" ${cfg.showLatestGrid !== false ? 'checked' : ''}>
          <span>إظهار شبكة أحدث 6 منتجات محدثة</span>
        </label>
      </div>

      <div class="filter-group" style="margin-bottom:1rem">
        <label class="filter-label" for="hp-featured-select">تثبيت منتجات محددة في قائمة أبرز العروض (اختياري — حتى 4 منتجات)</label>
        <select id="hp-featured-select" class="filter-select" multiple size="5" style="min-height:130px">
          ${state.catalog
            .slice(0, 60)
            .map(p => {
              const k = p.variantKey || p.id || p.name;
              const low = getLowestAvailableCashPrice(p);
              return `<option value="${escapeHtml(k)}" ${featuredSet.has(k) ? 'selected' : ''}>${escapeHtml(p.name)} (${low !== null ? currencyFmt.format(low) : 'تحقق بالمتجر'})</option>`;
            })
            .join('')}
        </select>
        <span style="font-size:0.76rem;color:var(--text-muted)">اضغط Ctrl/Cmd لاختيار أكثر من منتج، أو اتركها بدون تحديد لعرض أحدث المنتجات تلقائيًا.</span>
      </div>

      <div style="display:flex;gap:0.75rem;align-items:center;flex-wrap:wrap">
        <button type="button" id="hp-save-settings-btn" class="btn-primary">حفظ إعدادات الصفحة الرئيسية في Firestore</button>
        <span id="hp-save-feedback" style="font-size:0.86rem"></span>
      </div>
    </div>
  `;

  const saveBtn = viewport.querySelector('#hp-save-settings-btn');
  const fb = viewport.querySelector('#hp-save-feedback');
  if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
      try {
        saveBtn.disabled = true;
        const sel = viewport.querySelector('#hp-featured-select');
        const selectedKeys = sel ? Array.from(sel.selectedOptions).map(o => o.value).slice(0, 4) : [];
        const nextCfg = {
          spotlightTitle: viewport.querySelector('#hp-spotlight-title').value.trim(),
          announcementBanner: viewport.querySelector('#hp-banner-text').value.trim(),
          showSpotlight: viewport.querySelector('#hp-show-spotlight').checked,
          showCategoriesGrid: viewport.querySelector('#hp-show-categories').checked,
          showLatestGrid: viewport.querySelector('#hp-show-latest').checked,
          featuredVariantKeys: selectedKeys
        };
        const saved = await saveSiteSettings('homepage', nextCfg);
        state.homepageConfig = { ...state.homepageConfig, ...saved };
        fb.className = 'state-ok';
        fb.textContent = 'تم حفظ إعدادات الصفحة الرئيسية بنجاح ✓';
      } catch (err) {
        fb.className = 'state-err';
        fb.textContent = `خطأ: ${err.message}`;
      } finally {
        saveBtn.disabled = false;
      }
    });
  }
}

function renderAdminSocialCenterTab(viewport) {
  const productsWithDirectPrice = state.catalog.filter(p => getLowestAvailableCashPrice(p) !== null);
  const samplePool = productsWithDirectPrice.length > 0 ? productsWithDirectPrice : state.catalog;
  const defaultProduct = samplePool[0] || null;

  viewport.innerHTML = `
    <div class="form-card">
      <div class="admin-section-header">
        <div>
          <h2>مركز التسويق الاجتماعي والاستوديو المرئي (Social Media Marketing Center MVP)</h2>
          <p style="font-size:0.86rem;color:var(--text-secondary);margin:0.25rem 0 0">
            مولّد منشورات باللهجة المصرية من العروض المباشرة الموثقة فقط، مع استوديو تصميم بطاقات PNG وتقويم محتوى بتوقيت القاهرة وتصدير يدوي آمن (بدون حفظ أي رموز سرية في المتصفح).
          </p>
        </div>
      </div>

      <div class="social-studio-grid">
        <!-- Column 1: Copy Generator & Controls -->
        <div>
          <div class="admin-form-grid" style="grid-template-columns:1fr 1fr;margin-bottom:0.75rem">
            <div class="filter-group">
              <label class="filter-label" for="soc-template-type">قالب المنشور التسويقي</label>
              <select id="soc-template-type" class="filter-select">
                <option value="best_price_today">🔥 أفضل سعر كاش اليوم (Best Price Today)</option>
                <option value="price_drop_alert">📉 تنبيه انخفاض سعر موثق (Verified Price Drop)</option>
                <option value="product_comparison">⚖️ مقارنة بين نسختين أو متاجر (Comparison)</option>
                <option value="category_top">🏆 أبرز عروض القسم اليوم (Category Top Deals)</option>
                <option value="buying_guide">💡 نصيحة شراء ذكية للمستهلك المصري</option>
                <option value="merchant_spotlight">🏪 تسليط ضوء على متجر موثق</option>
              </select>
            </div>
            <div class="filter-group">
              <label class="filter-label" for="soc-platform">المنصة المستهدفة (UTM Source)</label>
              <select id="soc-platform" class="filter-select">
                <option value="telegram">تيليجرام (Telegram Channel)</option>
                <option value="facebook">فيسبوك (Facebook Page)</option>
                <option value="whatsapp">واتساب (WhatsApp Channel)</option>
                <option value="instagram">انستجرام (Instagram Feed / Story)</option>
                <option value="tiktok">تيك توك / ريلز (TikTok / Reels)</option>
                <option value="x">منصة إكس (X / Twitter)</option>
              </select>
            </div>
          </div>

          <div class="admin-form-grid" style="grid-template-columns:1fr 1fr;margin-bottom:0.75rem">
            <div class="filter-group">
              <label class="filter-label" for="soc-product-select">اختر المنتج (عروض مباشرة موثقة فقط)</label>
              <select id="soc-product-select" class="filter-select">
                ${samplePool
                  .map(p => {
                    const k = p.variantKey || p.id || p.name;
                    const low = getLowestAvailableCashPrice(p);
                    return `<option value="${escapeHtml(k)}">${escapeHtml(p.name)} — ${low !== null ? currencyFmt.format(low) : 'بدون سعر مباشر'}</option>`;
                  })
                  .join('')}
              </select>
            </div>
            <div class="filter-group">
              <label class="filter-label" for="soc-canvas-format">مقاس التصميم المرئي (Canvas PNG)</label>
              <select id="soc-canvas-format" class="filter-select">
                <option value="1080x1080">مربع انستجرام وفيسبوك (1080×1080)</option>
                <option value="1080x1920">ستوري وريلز وتيك توك (1080×1920)</option>
                <option value="1200x630">بطاقة مشاركة تيليجرام وفيسبوك (1200×630)</option>
                <option value="1000x1500">بطاقة بنترست الطولية (1000×1500)</option>
              </select>
            </div>
          </div>

          <div class="admin-form-grid" style="grid-template-columns:1fr 1fr 1fr;margin-bottom:0.75rem">
            <div class="filter-group">
              <label class="filter-label" for="soc-campaign-input">اسم الحملة (utm_campaign)</label>
              <input id="soc-campaign-input" type="text" class="filter-select tabular-nums" value="egypt_cash_deals">
            </div>
            <div class="filter-group">
              <label class="filter-label" for="soc-schedule-date">موعد النشر (توقيت القاهرة)</label>
              <input id="soc-schedule-date" type="datetime-local" class="filter-select tabular-nums" value="${new Date().toISOString().slice(0, 16)}">
            </div>
            <div class="filter-group">
              <label class="filter-label" for="soc-workflow-status">حالة المراجعة والجدولة</label>
              <select id="soc-workflow-status" class="filter-select">
                <option value="draft">مسودة (Draft)</option>
                <option value="review">قيد المراجعة (Review)</option>
                <option value="approved">معتمد للنشر (Approved)</option>
                <option value="scheduled">مجدول (Scheduled)</option>
                <option value="exported">تم التصدير والنشر (Exported)</option>
              </select>
            </div>
          </div>

          <div class="filter-group" style="margin-bottom:0.75rem">
            <label class="filter-label" for="soc-caption-textarea">نص المنشور الجاهز للنشر (قابل للتعديل مع رابط UTM الموثق)</label>
            <textarea id="soc-caption-textarea" class="code-textarea" style="min-height:210px;font-family:var(--font-sans);line-height:1.65"></textarea>
          </div>

          <div style="display:flex;gap:0.5rem;flex-wrap:wrap">
            <button type="button" id="soc-regenerate-btn" class="btn-secondary">🔄 توليد النص والبطاقة</button>
            <button type="button" id="soc-copy-caption-btn" class="btn-primary">📋 نسخ نص المنشور</button>
            <button type="button" id="soc-download-png-btn" class="btn-secondary">🖼 تنزيل الصورة (PNG)</button>
            <button type="button" id="soc-save-calendar-btn" class="btn-outline">📅 حفظ في تقويم المحتوى</button>
          </div>

          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.75rem;padding-top:0.75rem;border-top:1px solid var(--border-hairline)">
            <span style="font-size:0.8rem;color:var(--text-secondary);align-self:center">مشاركة يدوية سريعة:</span>
            <a id="soc-share-tg" href="#" target="_blank" rel="noopener noreferrer" class="btn-xs btn-xs-primary" style="text-decoration:none">Telegram ↗</a>
            <a id="soc-share-wa" href="#" target="_blank" rel="noopener noreferrer" class="btn-xs btn-xs-primary" style="text-decoration:none">WhatsApp ↗</a>
            <a id="soc-share-fb" href="#" target="_blank" rel="noopener noreferrer" class="btn-xs" style="text-decoration:none">Facebook ↗</a>
            <a id="soc-share-x" href="#" target="_blank" rel="noopener noreferrer" class="btn-xs" style="text-decoration:none">X (Twitter) ↗</a>
          </div>
          <div id="soc-feedback" style="margin-top:0.65rem;font-size:0.85rem"></div>
        </div>

        <!-- Column 2: Visual Content Studio Canvas Preview -->
        <div class="social-canvas-preview-wrap">
          <div style="font-size:0.82rem;font-weight:700;color:var(--text-secondary)">معاينة البطاقة المرئية (HTML5 Canvas RTL)</div>
          <canvas id="soc-preview-canvas" width="1080" height="1080"></canvas>
          <div id="soc-price-validation-badge" style="font-size:0.78rem;text-align:center"></div>
        </div>
      </div>
    </div>

    <!-- Editorial Calendar & Saved Posts Table -->
    <div class="form-card">
      <div class="admin-section-header">
        <div>
          <h2>تقويم المحتوى الاجتماعي وسير عمل المراجعة (${state.socialPostsList.length})</h2>
          <p style="font-size:0.84rem;color:var(--text-secondary);margin:0.2rem 0 0">
            يتحقق النظام تلقائيًا من تطابق السعر المحفوظ في المنشور مع أحدث سعر نقدي مباشر في الكتالوج قبل التصدير.
          </p>
        </div>
      </div>
      ${
        state.socialPostsList.length === 0
          ? `<p style="color:var(--text-muted)">لا توجد منشورات محفوظة في التقويم بعد. قم بتوليد منشور أعلاه واضغط «حفظ في تقويم المحتوى».</p>`
          : `
        <div class="table-container" style="margin-bottom:0">
          <table class="data-table">
            <thead>
              <tr>
                <th>الموعد (القاهرة)</th>
                <th>المنصة / القالب</th>
                <th>المنتج والمتجر</th>
                <th>السعر وقت الإعداد</th>
                <th>التحقق الآن قبل النشر</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              ${state.socialPostsList
                .map(post => {
                  const liveProd = state.catalog.find(
                    p => (p.variantKey || p.id || p.name) === post.variantKey
                  );
                  const currentLow = liveProd ? getLowestAvailableCashPrice(liveProd) : null;
                  const priceMatches = currentLow !== null && currentLow === Number(post.verifiedPriceEgp);
                  return `
                    <tr>
                      <td class="tabular-nums" style="font-size:0.8rem">${escapeHtml(post.scheduledDate || '—')}</td>
                      <td>
                        <strong>${escapeHtml(post.platform)}</strong>
                        <div style="font-size:0.75rem;color:var(--text-muted)">${escapeHtml(post.templateType)}</div>
                      </td>
                      <td>
                        <strong>${escapeHtml(post.productName)}</strong>
                        <div style="font-size:0.75rem;color:var(--text-muted)">${escapeHtml(post.retailer)}</div>
                      </td>
                      <td class="tabular-nums">${currencyFmt.format(post.verifiedPriceEgp || 0)}</td>
                      <td>
                        ${
                          priceMatches
                            ? `<span class="state-ok">✓ السعر مطابق (${currencyFmt.format(currentLow)})</span>`
                            : currentLow !== null
                              ? `<span class="state-warn">⚠ تغير السعر الآن إلى ${currencyFmt.format(currentLow)}</span>`
                              : `<span class="state-err">غير متاح حاليًا</span>`
                        }
                      </td>
                      <td><span class="badge-subtle">${escapeHtml(post.status)}</span></td>
                      <td>
                        <div style="display:flex;gap:0.35rem;flex-wrap:wrap">
                          <button type="button" class="btn-xs soc-load-post-btn" data-id="${escapeHtml(post.postId)}">فتح وتصدير</button>
                          <button type="button" class="btn-xs soc-delete-post-btn" data-id="${escapeHtml(post.postId)}">حذف</button>
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `
      }
    </div>
  `;

  const templateEl = viewport.querySelector('#soc-template-type');
  const platformEl = viewport.querySelector('#soc-platform');
  const productEl = viewport.querySelector('#soc-product-select');
  const formatEl = viewport.querySelector('#soc-canvas-format');
  const campaignEl = viewport.querySelector('#soc-campaign-input');
  const scheduleEl = viewport.querySelector('#soc-schedule-date');
  const statusEl = viewport.querySelector('#soc-workflow-status');
  const captionEl = viewport.querySelector('#soc-caption-textarea');
  const canvas = viewport.querySelector('#soc-preview-canvas');
  const valBadge = viewport.querySelector('#soc-price-validation-badge');
  const fb = viewport.querySelector('#soc-feedback');

  const buildSocialPostContent = () => {
    const vKey = productEl?.value || (defaultProduct ? defaultProduct.variantKey || defaultProduct.id : '');
    const product = state.catalog.find(p => (p.variantKey || p.id || p.name) === vKey) || defaultProduct;
    if (!product) return null;

    const { directOffers } = splitProductOffers(product);
    const sortedDirect = [...directOffers].sort(
      (a, b) => (a.cashPrice ?? a.price ?? 9999999) - (b.cashPrice ?? b.price ?? 9999999)
    );
    const bestOffer = currentOffers(sortedDirect)[0] || null;
    const lowestPrice = getLowestAvailableCashPrice(product);
    const secondOffer = currentOffers(sortedDirect)[1] || null;
    const platform = platformEl?.value || 'telegram';
    const templateType = templateEl?.value || 'best_price_today';
    const campaign = (campaignEl?.value || 'egypt_cash_deals').trim();

    const productUrl = new URL(canonicalUrl(productPath(vKey)));
    productUrl.searchParams.set('utm_source', platform);
    productUrl.searchParams.set('utm_medium', 'social');
    productUrl.searchParams.set('utm_campaign', campaign);
    productUrl.searchParams.set('utm_content', templateType);

    const latestTs = getProductLatestTimestamp(product);
    const checkedLabel = latestTs ? dateFmt.format(new Date(latestTs)) : dateFmt.format(new Date());
    const priceStr = lowestPrice !== null ? currencyFmt.format(lowestPrice) : 'تحقق من السعر الآن';
    const retailerName = bestOffer?.retailer || 'متجر رسمي موثق';
    const warrantyAr = formatWarrantyLabelAr(bestOffer || product, product);
    const specsLine = [product.brand, product.storage, product.ram ? `رام ${product.ram}` : null, warrantyAr]
      .filter(Boolean)
      .join(' · ');

    let copy = '';
    if (templateType === 'price_drop_alert') {
      copy = `📉 رصدنا أقل سعر كاش موثق في مصر!\n\n📱 ${product.name}\n🔹 المواصفات: ${specsLine}\n💰 السعر النقدي الحالي: ${priceStr} لدى ${retailerName}\n🕒 آخر تحقق: ${checkedLabel}\n\nقارن عروض المتاجر وتأكد من تكلفة الشحن قبل الشراء:\n${productUrl.href}\n\n#PriceHub_Egypt #أسعار_الموبايلات #عروض_مصر #مقارنة_أسعار`;
    } else if (templateType === 'product_comparison') {
      const compLine = secondOffer
        ? `• ${retailerName}: ${priceStr}\n• ${secondOffer.retailer}: ${currencyFmt.format(secondOffer.cashPrice ?? secondOffer.price)}`
        : `• أفضل عرض مباشر حاليًا لدى ${retailerName} بسعر ${priceStr} (${sortedDirect.length} عرض مباشر موثق)`;
      copy = `⚖️ مقارنة الأسعار النقدية (الكاش) في السوق المصري:\n\n📦 ${product.name}\n${compLine}\n\n✅ نعرض السعر النقدي الفعلي مفصولًا عن التقسيط وروابط البحث.\n🔗 شاهد جدول المقارنة الكامل وسجل تغير السعر:\n${productUrl.href}\n\n#PriceHub_Egypt #مقارنة_أسعار #سوق_مصر`;
    } else if (templateType === 'buying_guide') {
      copy = `💡 نصيحة شراء ذكية قبل ما تشتري ${product.name} في مصر:\n\n1️⃣ قارن السعر النقدي (الكاش) الصافي بدون خلط مع أقساط البنوك.\n2️⃣ تأكد من مطابقة السعة (${product.storage || 'النسخة'}) ونوع الضمان (${warrantyAr}).\n3️⃣ أقل سعر مباشر مرصود اليوم: ${priceStr} لدى ${retailerName} (بتاريخ ${checkedLabel}).\n\n🔗 تفاصيل العروض المباشرة:\n${productUrl.href}\n\n#دليل_الشراء #PriceHub_Egypt #إلكترونيات_مصر`;
    } else if (templateType === 'merchant_spotlight') {
      copy = `🏪 عرض موثق من متجر ${retailerName} على PriceHub Egypt:\n\n✨ ${product.name}\n💵 السعر النقدي (الكاش): ${priceStr}\n🚚 الشحن: ${bestOffer?.shippingCost === 0 ? 'شحن مجاني' : bestOffer?.shippingCost ? currencyFmt.format(bestOffer.shippingCost) : 'حسب المحافظة'}\n🕒 وقت التحقق: ${checkedLabel}\n\n🔗 رابط العرض والمقارنة:\n${productUrl.href}\n\n#PriceHub_Egypt #متاجر_مصر`;
    } else if (templateType === 'category_top') {
      const catObj = CATEGORIES.find(c => c.id === product.category);
      copy = `🏆 من أبرز عروض قسم ${catObj ? catObj.nameAr : 'الإلكترونيات'} اليوم في مصر:\n\n🔹 ${product.name}\n💰 أقل سعر كاش مباشر: ${priceStr} (${retailerName})\n📊 عدد العروض المباشرة الموثقة: ${sortedDirect.length}\n🕒 آخر تحديث: ${checkedLabel}\n\n🔗 استعرض كل العروض:\n${productUrl.href}\n\n#PriceHub_Egypt #عروض_الكاش #مصر`;
    } else {
      copy = `🔥 أفضل سعر كاش مرصود اليوم في مصر!\n\n📦 ${product.name}\n🔹 ${specsLine}\n💰 أقل سعر نقدي مباشر: ${priceStr}\n🏪 المتجر: ${retailerName}\n🕒 آخر تحقق: ${checkedLabel}\n\n🔗 قارن الأسعار واشتري مباشرة:\n${productUrl.href}\n\n#PriceHub_Egypt #أفضل_سعر #مقارنة_أسعار_مصر`;
    }

    if (captionEl) captionEl.value = copy;

    // Update Share Intent Links
    const encodedText = encodeURIComponent(copy);
    const encodedUrl = encodeURIComponent(productUrl.href);
    const tgLink = viewport.querySelector('#soc-share-tg');
    if (tgLink) tgLink.href = `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`;
    const waLink = viewport.querySelector('#soc-share-wa');
    if (waLink) waLink.href = `https://api.whatsapp.com/send?text=${encodedText}`;
    const fbLink = viewport.querySelector('#soc-share-fb');
    if (fbLink) fbLink.href = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
    const xLink = viewport.querySelector('#soc-share-x');
    if (xLink) xLink.href = `https://twitter.com/intent/tweet?text=${encodedText}`;

    if (valBadge) {
      valBadge.innerHTML =
        lowestPrice !== null
          ? `<span class="state-ok">✓ السعر موثق من عرض مباشر متاح الآن (${priceStr} — ${escapeHtml(retailerName)})</span>`
          : `<span class="state-warn">⚠ هذا المنتج لا يملك عرض شراء مباشر حاليًا</span>`;
    }

    // Draw Branded Arabic RTL Card on HTML5 Canvas
    if (canvas) {
      const [wStr, hStr] = (formatEl?.value || '1080x1080').split('x');
      const W = Number(wStr) || 1080;
      const H = Number(hStr) || 1080;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, '#052e16');
        grad.addColorStop(0.55, '#065f46');
        grad.addColorStop(1, '#047857');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Card inner frame
        const pad = Math.round(W * 0.06);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(pad, pad, W - pad * 2, H - pad * 2, 28);
        ctx.fill();

        ctx.direction = 'rtl';
        ctx.textAlign = 'right';

        // Header brand bar
        ctx.fillStyle = '#065f46';
        ctx.font = `800 ${Math.round(W * 0.038)}px "IBM Plex Sans Arabic", sans-serif`;
        ctx.fillText('PriceHub Egypt · برايس هاب مصر', W - pad * 1.8, pad * 2.2);

        // Kicker badge
        ctx.fillStyle = '#ecfdf5';
        ctx.beginPath();
        ctx.roundRect(W - pad * 1.8 - Math.round(W * 0.42), pad * 2.6, Math.round(W * 0.42), Math.round(W * 0.065), 14);
        ctx.fill();
        ctx.fillStyle = '#047857';
        ctx.font = `700 ${Math.round(W * 0.028)}px "IBM Plex Sans Arabic", sans-serif`;
        ctx.fillText('عرض نقدي مباشر وموثق (Cash EGP)', W - pad * 2.0, pad * 2.6 + Math.round(W * 0.044));

        // Product Name (wrapped up to 2 lines)
        ctx.fillStyle = '#18181b';
        ctx.font = `800 ${Math.round(W * 0.046)}px "IBM Plex Sans Arabic", sans-serif`;
        const words = String(product.name || '').split(/\s+/);
        let line1 = '';
        let line2 = '';
        for (const w of words) {
          if ((line1 + ' ' + w).trim().length <= 30) {
            line1 = (line1 + ' ' + w).trim();
          } else {
            line2 = (line2 + ' ' + w).trim();
          }
        }
        const titleY = Math.round(H * 0.36);
        ctx.fillText(line1, W - pad * 1.8, titleY);
        if (line2) {
          ctx.fillText(line2.slice(0, 34), W - pad * 1.8, titleY + Math.round(W * 0.062));
        }

        // Specs line
        ctx.fillStyle = '#52525b';
        ctx.font = `600 ${Math.round(W * 0.028)}px "IBM Plex Sans Arabic", sans-serif`;
        ctx.fillText(specsLine, W - pad * 1.8, titleY + Math.round(W * 0.135));

        // Price Highlight Box
        const boxY = Math.round(H * 0.55);
        const boxH = Math.round(H * 0.21);
        ctx.fillStyle = '#ecfdf5';
        ctx.beginPath();
        ctx.roundRect(pad * 1.8, boxY, W - pad * 3.6, boxH, 20);
        ctx.fill();

        ctx.fillStyle = '#065f46';
        ctx.font = `700 ${Math.round(W * 0.028)}px "IBM Plex Sans Arabic", sans-serif`;
        ctx.fillText(`أقل سعر كاش مباشر لدى ${retailerName}:`, W - pad * 2.3, boxY + Math.round(boxH * 0.32));

        ctx.fillStyle = '#047857';
        ctx.font = `800 ${Math.round(W * 0.072)}px "IBM Plex Sans Arabic", sans-serif`;
        ctx.fillText(priceStr, W - pad * 2.3, boxY + Math.round(boxH * 0.78));

        // Footer timestamp & domain
        ctx.fillStyle = '#71717a';
        ctx.font = `600 ${Math.round(W * 0.024)}px "IBM Plex Sans Arabic", sans-serif`;
        ctx.fillText(`آخر تحقق: ${checkedLabel} · ossama-hashim.cv/apps/pricehub/`, W - pad * 1.8, H - pad * 1.6);
      }
    }

    return {
      variantKey: vKey,
      productName: product.name,
      verifiedPriceEgp: lowestPrice || 0,
      retailer: retailerName,
      templateType,
      platform,
      utmCampaign: campaign,
      targetUrl: productUrl.href,
      captionText: copy,
      scheduledDate: scheduleEl?.value || new Date().toISOString().slice(0, 16),
      status: statusEl?.value || 'draft'
    };
  };

  buildSocialPostContent();

  for (const el of [templateEl, platformEl, productEl, formatEl, campaignEl]) {
    if (el) el.addEventListener('change', () => buildSocialPostContent());
  }

  const regenBtn = viewport.querySelector('#soc-regenerate-btn');
  if (regenBtn) {
    regenBtn.addEventListener('click', () => {
      buildSocialPostContent();
      if (fb) fb.innerHTML = `<span class="state-ok">✓ تم تحديث نص المنشور والبطاقة المرئية من بيانات الكتالوج الموثقة.</span>`;
    });
  }

  const copyBtn = viewport.querySelector('#soc-copy-caption-btn');
  if (copyBtn && captionEl) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(captionEl.value);
        if (fb) fb.innerHTML = `<span class="state-ok">✓ تم نسخ نص المنشور مع رابط UTM إلى الحافظة.</span>`;
      } catch {
        captionEl.select();
        document.execCommand('copy');
        if (fb) fb.innerHTML = `<span class="state-ok">✓ تم نسخ النص.</span>`;
      }
    });
  }

  const dlBtn = viewport.querySelector('#soc-download-png-btn');
  if (dlBtn && canvas) {
    dlBtn.addEventListener('click', () => {
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `pricehub-social-${formatEl?.value || '1080x1080'}.png`;
      a.click();
      if (fb) fb.innerHTML = `<span class="state-ok">✓ تم تنزيل البطاقة المرئية بصيغة PNG.</span>`;
    });
  }

  const saveCalBtn = viewport.querySelector('#soc-save-calendar-btn');
  if (saveCalBtn) {
    saveCalBtn.addEventListener('click', async () => {
      try {
        saveCalBtn.disabled = true;
        const currentPayload = buildSocialPostContent();
        if (!currentPayload) throw new Error('اختر منتجًا أولًا');
        currentPayload.captionText = captionEl ? captionEl.value : currentPayload.captionText;
        await saveSocialPost(currentPayload);
        state.socialPostsList = await listSocialPosts();
        renderAdminSocialCenterTab(viewport);
      } catch (err) {
        if (fb) fb.innerHTML = `<span class="state-err">خطأ: ${escapeHtml(err.message)}</span>`;
      } finally {
        saveCalBtn.disabled = false;
      }
    });
  }

  for (const loadBtn of viewport.querySelectorAll('.soc-load-post-btn')) {
    loadBtn.addEventListener('click', () => {
      const id = loadBtn.dataset.id;
      const found = state.socialPostsList.find(x => x.postId === id);
      if (!found) return;
      if (productEl) productEl.value = found.variantKey;
      if (templateEl) templateEl.value = found.templateType;
      if (platformEl) platformEl.value = found.platform;
      if (campaignEl) campaignEl.value = found.utmCampaign || 'egypt_cash_deals';
      if (scheduleEl && found.scheduledDate) scheduleEl.value = found.scheduledDate;
      if (statusEl && found.status) statusEl.value = found.status;
      buildSocialPostContent();
      if (captionEl && found.captionText) captionEl.value = found.captionText;
      if (fb) fb.innerHTML = `<span class="state-ok">✓ تم تحميل المنشور من التقويم وتم التحقق من السعر الآن.</span>`;
    });
  }

  for (const delBtn of viewport.querySelectorAll('.soc-delete-post-btn')) {
    delBtn.addEventListener('click', async () => {
      const id = delBtn.dataset.id;
      await deleteSocialPost(id);
      state.socialPostsList = await listSocialPosts();
      renderAdminSocialCenterTab(viewport);
    });
  }
}

function renderProductDetailView(container, rawVariantKey) {
  let variantKey = rawVariantKey;
  try {
    variantKey = decodeURIComponent(rawVariantKey);
  } catch {
    variantKey = rawVariantKey;
  }
  const product = state.catalog.find(
    p => (p.variantKey || p.id || p.name) === variantKey || p.pageId === variantKey
  );
  if (product) variantKey = product.variantKey || product.id;

  if (!product) {
    setDocumentMeta(
      'المنتج غير موجود',
      'لم يتم العثور على نسخة المنتج المطلوبة في الكتالوج الحالي.',
      window.location.pathname,
      { noindex: true }
    );
    container.innerHTML = `
      <div class="state-box">
        <h1>نسخة المنتج غير موجودة في الكتالوج الحالي</h1>
        <p>قد يكون المنتج قد أُزيل أثناء مراجعة جودة البيانات أو تغيّر معرّف النسخة. يمكنك العودة للرئيسية أو البحث عن نسخة مطابقة.</p>
        <div style="display:flex;justify-content:center;gap:0.75rem;flex-wrap:wrap">
          <a href="${appPath(`/`)}" class="btn-primary">العودة إلى الرئيسية</a>
          <a href="${appPath(`/phones`)}" class="btn-secondary">تصفح الموبايلات</a>
        </div>
      </div>
    `;
    return;
  }

  recordRecentlyViewed(product);

  const productImages = getProductImageUrls(product);
  const primaryImage = productImages[0] || null;

  const siblingVariants = state.catalog.filter(
    p => p.modelSlug && p.modelSlug === product.modelSlug
  );

  const isWatched = Boolean(state.watchlist[variantKey]);
  const isCompared = state.compareList.includes(variantKey);
  const lowestPrice = getLowestAvailableCashPrice(product);
  const historicObservation = lowestPrice === null ? getHistoricalPriceObservation(product) : null;
  const archivedPrice = historicObservation ? (historicObservation.cashPrice ?? historicObservation.price) : null;
  const { directOffers, searchShortcuts } = splitProductOffers(product);
  const sortedDirectOffers = [...directOffers].sort((a, b) => {
    const aIn = a.availability === 'in_stock' && a.available !== false ? 0 : 1;
    const bIn = b.availability === 'in_stock' && b.available !== false ? 0 : 1;
    if (aIn !== bIn) return aIn - bIn;
    return (a.cashPrice ?? a.price ?? 9999999) - (b.cashPrice ?? b.price ?? 9999999);
  });

  const verified = currentOffers(sortedDirectOffers);
  const prices = verified.map(o => o.cashPrice ?? o.price).filter(p => typeof p === 'number' && p > 0);
  const lowPrice = prices.length > 0 ? Math.min(...prices) : null;
  const highPrice = prices.length > 0 ? Math.max(...prices) : null;

  const archiveAllowed = state.catalogManifest?.archiveSeo?.productPageIds?.includes(product.pageId) &&
    hasSubstantiveHistoricalRecord(product);
  setDocumentMeta(
    verified.length ? `مقارنة أسعار ${product.name}` : `مواصفات ${product.name} وسجل الأسعار التاريخي في مصر`,
    verified.length ? `قارن عروض المتاجر لـ ${product.name} بالجنيه المصري (السعر النقدي قبل الشحن)، مع حالة التوفر والضمان وسجل تغير الأسعار.` :
      `مواصفات وسجل أسعار ${product.name}؛ لا يوجد سعر شراء حالي مؤكد خلال ٤٨ ساعة. القراءات السابقة مؤرخة للمرجع فقط.`,
    `${productPath(variantKey)}`,
    { ogType: 'product', ogImageUrl: primaryImage, noindex: verified.length === 0 && !archiveAllowed }
  );

  // Prevent duplicate Product JSON-LD: remove any pre-rendered SSR Product script before updating #product-json-ld
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    if (s.id === 'product-json-ld') continue;
    try {
      const parsed = JSON.parse(s.textContent || '{}');
      if (parsed && parsed['@type'] === 'Product') s.remove();
    } catch {
      // Ignore malformed scripts
    }
  }

  let productJsonLd = document.querySelector('#product-json-ld');
  if (!productJsonLd) {
    productJsonLd = document.createElement('script');
    productJsonLd.id = 'product-json-ld';
    productJsonLd.type = 'application/ld+json';
    document.head.appendChild(productJsonLd);
  }
  const schemaPayload = {
    '@context': 'https://schema.org/',
    '@type': 'Product',
    name: product.name,
    sku: product.offers?.[0]?.sku || product.pageId || variantKey,
    url: canonicalUrl(productPath(variantKey)),
    ...(productImages.length > 0 ? { image: productImages.length === 1 ? productImages[0] : productImages } : {}),
    ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
    category: product.category
  };
  if (lowPrice !== null && lowPrice > 0) {
    schemaPayload.offers = {
      '@type': 'AggregateOffer',
      priceCurrency: 'EGP',
      lowPrice,
      highPrice: highPrice !== null ? highPrice : lowPrice,
      offerCount: verified.length,
      offers: verified
        .filter(o => typeof (o.cashPrice ?? o.price) === 'number' && (o.cashPrice ?? o.price) > 0)
        .map(o => {
          const validMs = (Date.parse(o.checkedAt || '') || Date.now()) + 48 * 3600 * 1000;
          const shippingDetails = {
            '@type': 'OfferShippingDetails',
            shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'EG' }
          };
          if (
            o.shippingCost !== null &&
            o.shippingCost !== undefined &&
            o.shippingCost !== '' &&
            Number.isFinite(Number(o.shippingCost)) &&
            Number(o.shippingCost) >= 0
          ) {
            shippingDetails.shippingRate = {
              '@type': 'MonetaryAmount',
              value: Math.round(Number(o.shippingCost)),
              currency: 'EGP'
            };
          }
          return {
            '@type': 'Offer',
            price: o.cashPrice ?? o.price,
            priceCurrency: 'EGP',
            priceValidUntil: new Date(validMs).toISOString().slice(0, 10),
            availability: 'https://schema.org/InStock',
            shippingDetails,
            seller: {
              '@type': 'Organization',
              name: o.retailer
            },
            url: o.url
          };
        })
    };
  }
  productJsonLd.textContent = JSON.stringify(schemaPayload);

  const isHttpsOffer = o => {
    if (!o?.url) return false;
    try {
      return new URL(o.url).protocol === 'https:';
    } catch {
      return false;
    }
  };
  const bestOffer = verified.find(isHttpsOffer) || null;
  const bestSafeHref = bestOffer?.url ? getSafeOutboundHref(bestOffer.url, bestOffer.merchantId) : null;

  const allHistoryRows = [];
  for (const off of sortedDirectOffers) {
    const hist = Array.isArray(off.priceHistory) ? off.priceHistory : [];
    for (const h of hist) {
      if (typeof h.cashPrice === 'number' && h.cashPrice > 0) {
        allHistoryRows.push({
          retailer: off.retailer,
          cashPrice: h.cashPrice,
          checkedAt: h.checkedAt,
          availability: h.availability || 'in_stock'
        });
      }
    }
  }
  allHistoryRows.sort((a, b) => new Date(b.checkedAt).getTime() - new Date(a.checkedAt).getTime());

  const renderWarrantyBadgeHtml = offerOrWarranty => {
    const isObj = offerOrWarranty && typeof offerOrWarranty === 'object';
    const wVal = isObj ? offerOrWarranty.warranty || product.warranty : offerOrWarranty || product.warranty;
    const verified = isObj
      ? Boolean(offerOrWarranty.warrantyVerified)
      : Boolean(product.warrantyVerified);
    if (wVal === 'international') {
      return '<span class="warranty-badge warranty-badge-intl">ضمان دولي — تحقق من الضريبة</span>';
    }
    if (wVal === 'store_warranty' || wVal === 'seller') {
      return '<span class="warranty-badge warranty-badge-store">ضمان المتجر</span>';
    }
    if (wVal === 'local_official' && verified) {
      return '<span class="warranty-badge warranty-badge-local">ضمان محلي رسمي</span>';
    }
    if (wVal === 'none') {
      return '<span class="warranty-badge warranty-badge-unverified">بدون ضمان</span>';
    }
    return '<span class="warranty-badge warranty-badge-unverified">تحقق من الضمان لدى المتجر</span>';
  };

  const conditionAr =
    product.condition === 'used' ? 'مستعمل' : product.condition === 'refurbished' ? 'مجدد' : 'جديد';
  const warrantyAr = formatWarrantyLabelAr(product);
  const savingsEval = evaluateProductSavings(product);
  const lastObservationLabel = historicObservation ? formatDateAr(historicObservation.checkedAt) : savingsEval.latestObservationAt
    ? formatDateAr(savingsEval.latestObservationAt)
    : 'غير متوفر بعد';
  const bestOfferIsInStock = bestOffer && bestOffer.availability === 'in_stock' && bestOffer.available !== false;
  const affiliateDisclosure = getAffiliateDisclosure();
  const quickCalcHref =
    lowestPrice !== null
      ? appPath(`/tools/cash-vs-installment?price=${Math.round(lowestPrice)}&name=${encodeURIComponent(product.name)}`)
      : appPath('/tools/cash-vs-installment');
  const estMonthly12 = lowestPrice !== null && lowestPrice >= 1000 ? Math.round(lowestPrice / 12) : null;

  // Strict compatible product-type alternatives (laptop -> laptop, earbuds -> earbuds; [] if none suitable)
  const productTypeKey = classifyProductType(product);
  const productTypeLabelAr = PRODUCT_TYPE_LABELS_AR[productTypeKey] || null;
  const budgetAlternatives = findCompatibleAlternatives(product, state.catalog, { limit: 3 });

  const pdpCoverageCalloutHtml =
    savingsEval.status === 'multi_store'
      ? `
        <div class="pdp-trust-callout pdp-trust-callout-ok" role="region" aria-label="ملخص المقارنة والتوفير التقديري">
          <div style="font-weight:700">
            ✓ ${escapeHtml(savingsEval.honestCoverageLabelAr)}${
              savingsEval.estimatedSavingsEgp > 0
                ? ` — توفير تقديري حتى <span class="tabular-nums">${currencyFmt.format(savingsEval.estimatedSavingsEgp)}</span> (${savingsEval.estimatedSavingsPercent}%) قبل الشحن`
                : ''
            }
          </div>
          <div style="font-size:0.82rem;color:var(--text-secondary);margin-top:0.2rem">
            أقل سعر كاش مؤكد: <strong class="tabular-nums">${currencyFmt.format(savingsEval.lowestOffer.cashPrice ?? savingsEval.lowestOffer.price)}</strong> لدى <strong>${escapeHtml(savingsEval.lowestOffer.retailer)}</strong> (قبل الشحن) · آخر رصد فعلي للسعر: <strong class="tabular-nums">${escapeHtml(lastObservationLabel)}</strong>
          </div>
          ${
            savingsEval.hasWarrantyDifference
              ? `<div class="pdp-warranty-warning">⚠️ تنبيه اختلاف الضمان: العروض المقارنة تختلف في نوع الضمان (${escapeHtml(savingsEval.warrantyLabels.join(' مقابل '))}). تأكد من مقارنة ضمان متكافئ قبل احتساب التوفير.</div>`
              : ''
          }
        </div>
      `
      : savingsEval.status === 'single_store'
        ? `
        <div class="pdp-trust-callout pdp-trust-callout-neutral" role="region" aria-label="حالة تغطية المتاجر">
          <div style="font-weight:700">ℹ️ ${escapeHtml(savingsEval.honestCoverageLabelAr)}</div>
          <div style="font-size:0.82rem;color:var(--text-secondary);margin-top:0.2rem">
            أقل سعر كاش مؤكد: <strong class="tabular-nums">${currencyFmt.format(savingsEval.lowestOffer.cashPrice ?? savingsEval.lowestOffer.price)}</strong> لدى <strong>${escapeHtml(savingsEval.lowestOffer.retailer)}</strong> (قبل الشحن) · آخر رصد فعلي للسعر: <strong class="tabular-nums">${escapeHtml(lastObservationLabel)}</strong>
          </div>
        </div>
      `
        : `
        <div class="pdp-trust-callout pdp-trust-callout-warn" role="region" aria-label="حالة التوافر">
          <div style="font-weight:700">⚠️ ${escapeHtml(savingsEval.honestCoverageLabelAr)}</div>
          <div style="font-size:0.82rem;color:var(--text-secondary);margin-top:0.2rem">
            لا يوجد سعر شراء حالي مؤكد. آخر قراءة تاريخية لهذه النسخة: <strong>${archivedPrice !== null ? currencyFmt.format(archivedPrice) : 'غير متاح'}</strong> ${historicObservation ? `لدى ${escapeHtml(historicObservation.retailer || historicObservation.merchantId)} بتاريخ ${escapeHtml(lastObservationLabel)}` : ''} · للمرجع فقط، دون احتسابها كعروض متاحة حاليًا.
          </div>
        </div>
      `;

  container.innerHTML = `
    <div style="margin-bottom:0.85rem;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem">
      <a href="${appPath(`/`)}" style="color:var(--accent-primary);text-decoration:none;font-weight:700;font-size:0.88rem">→ العودة إلى البحث العام والكتالوج</a>
      <a href="${appPath(`/compare`)}" style="color:var(--text-secondary);text-decoration:none;font-weight:600;font-size:0.84rem">جدول المقارنة بين المنتجات (${state.compareList.length}/4)</a>
    </div>

    <section class="hero-section">
      <div class="pdp-hero-grid ${primaryImage ? 'has-photo' : ''}">
        ${
          primaryImage
            ? `
          <div class="pdp-gallery-col">
            <div class="pdp-photo-box">
              <img id="pdp-main-photo" class="pdp-main-img" src="${escapeHtml(primaryImage)}" alt="${escapeHtml(product.name)}" referrerpolicy="no-referrer" width="320" height="260" onerror="this.closest('.pdp-gallery-col').style.display='none'">
            </div>
            ${
              productImages.length > 1
                ? `<div class="pdp-thumbs-row" aria-label="صور إضافية للمنتج">
                    ${productImages
                      .map(
                        (img, idx) => `
                      <button type="button" class="pdp-thumb-btn ${idx === 0 ? 'active' : ''}" data-pdp-img="${escapeHtml(img)}" aria-label="عرض صورة ${idx + 1}">
                        <img src="${escapeHtml(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" width="52" height="52">
                      </button>
                    `
                      )
                      .join('')}
                  </div>`
                : ''
            }
            <div class="pdp-photo-caption">صورة من مصدر العرض. راجع اللون ومحتويات العبوة لدى البائع.</div>
          </div>
        `
            : ''
        }

        <div class="pdp-info-col">
          <div class="meta-line">
            <span>العلامة: <strong>${escapeHtml(product.brand || 'غير محدد')}</strong></span>
            <span aria-hidden="true">·</span>
            <span>الموديل: <strong>${escapeHtml(product.model || product.name)}</strong></span>
            ${product.storage ? `<span aria-hidden="true">·</span><span>السعة: <strong class="tabular-nums">${escapeHtml(product.storage)}</strong></span>` : ''}
            ${product.ram ? `<span aria-hidden="true">·</span><span>الرام: <strong class="tabular-nums">${escapeHtml(product.ram)}</strong></span>` : ''}
            ${product.gtin ? `<span aria-hidden="true">·</span><span>GTIN: <strong class="tabular-nums">${escapeHtml(product.gtin)}</strong></span>` : ''}
          </div>

          <h1 class="hero-title" style="margin:0.45rem 0 0.35rem">${escapeHtml(product.name)}</h1>
          <p style="margin:0 0 0.8rem;color:var(--text-secondary);font-size:0.9rem">
            الحالة: <strong>${conditionAr}</strong> · الضمان: <strong>${warrantyAr}</strong> · آخر رصد فعلي للسعر: <strong class="tabular-nums">${escapeHtml(lastObservationLabel)}</strong>
          </p>

          <div style="display:flex;gap:0.55rem;align-items:center;flex-wrap:wrap">
            ${
              bestSafeHref
                ? `<a href="${escapeHtml(bestSafeHref)}" target="_blank" rel="${getOutboundRel(bestSafeHref, bestOffer?.merchantId)}" data-outbound-retailer="${escapeHtml(bestOffer.retailer)}" data-offer-type="direct" data-product-category="${escapeHtml(product.category || '')}" class="btn-primary" title="${bestOfferIsInStock ? 'اذهب للشراء من متجر' : 'عرض صفحة المتجر — نفد المخزون في آخر رصد'} ${escapeHtml(bestOffer.retailer)}">
                    ${bestOfferIsInStock ? `شراء مباشر من ${escapeHtml(bestOffer.retailer)} ↗` : `عرض المتجر (${escapeHtml(bestOffer.retailer)} — نفد المخزون) ↗`}
                  </a>`
                : ''
            }
            <button type="button" id="pdp-compare-btn" class="btn-secondary" aria-pressed="${isCompared}">
              ${isCompared ? 'في المقارنة ✓' : '+ قارن المنتج'}
            </button>
            <button type="button" id="pdp-watch-btn" class="btn-outline" aria-pressed="${isWatched}">
              ${isWatched ? 'محفوظ في المفضلة ✓' : '+ أضف للمفضلة'}
            </button>
          </div>

          ${pdpCoverageCalloutHtml}

          ${(() => {
            const perfEval = evaluateProductPerformance(product);
            const serviceInfo = getBrandServiceInfo(product.brand);
            return `
          <div class="pdp-decision-grid" aria-label="ملخص الأداء والضمان والصيانة في مصر">
            <div class="pdp-decision-chip">
              <span class="pdp-decision-kicker">مؤشر فئة الأداء (هاردوير)</span>
              <strong class="tabular-nums">${escapeHtml(perfEval.tierLabelAr)} · ${perfEval.score}/100</strong>
              <span style="font-size:0.78rem;color:var(--text-secondary)">${escapeHtml(perfEval.basisAr)}</span>
              <a href="${escapeHtml(perfEval.benchmarkUrl)}" target="_blank" rel="noopener noreferrer" class="pdp-decision-link">تحقق من المراجعات على ${escapeHtml(perfEval.benchmarkSource)} ↗</a>
            </div>
            <div class="pdp-decision-chip">
              <span class="pdp-decision-kicker">الصيانة والضمان وقطع الغيار في مصر</span>
              <strong>${escapeHtml(serviceInfo.serviceLabelAr)}</strong>
              <span style="font-size:0.8rem;color:var(--text-secondary)">قطع الغيار: ${escapeHtml(serviceInfo.partsLabelAr)}</span>
              <span style="font-size:0.76rem;color:var(--text-muted)">${escapeHtml(serviceInfo.noteAr)}</span>
            </div>
          </div>`;
          })()}

          ${
            estMonthly12 !== null
              ? `
            <div class="pdp-installment-strip">
              <span>💳 مثال حسابي فقط، وليس عرض تمويل من المتجر: <strong class="tabular-nums">${currencyFmt.format(estMonthly12)} / شهر</strong> (سعر الكاش ÷ 12، بدون احتساب فوائد أو رسوم أو شحن)</span>
              <a href="${escapeHtml(quickCalcHref)}" data-static-page="true" class="btn-outline" style="min-height:44px;padding:0.3rem 0.75rem;font-size:0.82rem">احسب خطة البنك أو ValU ←</a>
            </div>
          `
              : ''
          }

          ${
            siblingVariants.length > 1
              ? `
            <div style="margin-top:1.1rem;padding-top:0.9rem;border-top:1px solid var(--border-hairline)">
              <span style="font-size:0.84rem;font-weight:600;color:var(--text-secondary);margin-left:0.65rem">النسخ والسعات المنفصلة لهذا الموديل:</span>
              <div style="display:inline-flex;gap:0.45rem;flex-wrap:wrap;margin-top:0.35rem">
                ${siblingVariants
                  .map(sv => {
                    const svKey = sv.variantKey || sv.id;
                    const active = svKey === variantKey;
                    const svLabel = [sv.storage, sv.ram ? `رام ${sv.ram}` : null].filter(Boolean).join(' · ') || sv.name;
                    return `<a href="${productPath(svKey)}" class="${active ? 'btn-primary-sm' : 'btn-secondary'}" style="min-height:44px;padding:0.35rem 0.75rem;font-size:0.82rem">${escapeHtml(svLabel)}</a>`;
                  })
                  .join('')}
              </div>
            </div>
          `
              : ''
          }
        </div>
      </div>
    </section>

    <div class="stats-grid">
      <div class="stat-item">
        <div class="stat-label">${lowestPrice !== null && bestOffer ? `أقل كاش موثق لدى ${escapeHtml(bestOffer.retailer)} (قبل الشحن)` : archivedPrice !== null ? 'آخر سعر تاريخي مرصود (ليس سعر شراء حاليًا)' : 'أقل سعر نقدي مباشر وموثق'}</div>
        <div class="stat-value ${lowestPrice !== null ? 'state-ok' : ''} tabular-nums">${lowestPrice !== null ? currencyFmt.format(lowestPrice) : archivedPrice !== null ? currencyFmt.format(archivedPrice) : 'بانتظار عرض مباشر'}</div>
      </div>
      <div class="stat-item">
        <div class="stat-label">متاجر متاحة الآن (خلال ٤٨ ساعة)</div>
        <div class="stat-value tabular-nums">${savingsEval.retailerCount}</div>
      </div>
      <div class="stat-item">
        <div class="stat-label">توفير تقديري قبل الشحن</div>
        <div class="stat-value tabular-nums">${savingsEval.estimatedSavingsEgp > 0 ? `${currencyFmt.format(savingsEval.estimatedSavingsEgp)} (${savingsEval.estimatedSavingsPercent}%)` : '—'}</div>
      </div>
      <div class="stat-item">
        <div class="stat-label">آخر رصد فعلي للسعر</div>
        <div class="stat-value tabular-nums" style="font-size:0.95rem">${escapeHtml(lastObservationLabel)}</div>
      </div>
    </div>

    <h2 style="font-size:1.15rem;margin-bottom:0.45rem">1. ${verified.length ? 'عروض الشراء المباشر الموثقة' : 'سجل القراءات التاريخية — لا عروض مؤكدة حاليًا'}</h2>
    <p style="font-size:0.85rem;color:var(--text-secondary);margin-top:0;margin-bottom:0.9rem">
      تُعرض السعر النقدي وحالة المخزون والشحن والضمان بشكل مستقل لكل متجر. لا نحتسب أي عرض قديم أو غير متوفر ضمن التوفير التقديري، ولا نخلط روابط البحث بعروض الكاش المباشرة.
    </p>

    ${
      sortedDirectOffers.length === 0
        ? `
      <div class="state-box" style="margin-bottom:1.5rem">
        <h3 style="margin-top:0;font-size:1rem">لا توجد عروض شراء مباشر مسجلة لهذه النسخة حاليًا</h3>
        <p style="margin-bottom:0">التزامًا بدقة البيانات، لا نعرض أسعارًا تقديرية. يمكنك فحص السعر الآن مباشرة عبر روابط البحث السريع في المتاجر الرسمية بالأسفل.</p>
      </div>
    `
        : `
      <!-- Mobile Stacked Offer Cards (<= 768px) -->
      <div class="mobile-offers-stack" aria-label="بطاقات عروض الشراء المباشر على الموبايل">
        ${sortedDirectOffers
          .map((offer, idx) => {
            const cash = offer.cashPrice ?? offer.price;
            const ship = offer.shippingCost;
            const totalKnown = typeof cash === 'number' && typeof ship === 'number' ? cash + ship : null;
            const isBest = offer === bestOffer && verified.includes(offer) && typeof cash === 'number' && cash > 0;
            const safeHref = offer.ambiguous || offer.isStale || offer.deadUrlRemoved ? null : getSafeOutboundHref(offer.url, offer.merchantId);
            const extraNotes = [];
            if (offer.installmentMonthly && offer.installmentMonths) {
              extraNotes.push(`تقسيط: ${currencyFmt.format(offer.installmentMonthly)} × ${offer.installmentMonths} شهر`);
            }
            if (offer.couponCode) {
              extraNotes.push(`كوبون: ${offer.couponCode}`);
            }

            return `
              <article class="mobile-offer-card ${isBest ? 'best-offer' : ''}">
                <div class="mobile-offer-top">
                  <div>
                    <div class="mobile-offer-retailer">
                      ${escapeHtml(offer.retailer)}
                      ${isBest ? `<span class="badge-subtle" style="background:var(--accent-soft);color:var(--accent-primary);border-color:#a7f3d0;margin-right:0.35rem">الأقل سعرًا</span>` : ''}
                    </div>
                    <div style="margin-top:0.2rem">${renderWarrantyBadgeHtml(offer)}</div>
                    <div style="font-size:0.75rem;color:var(--text-muted);margin-top:0.15rem">
                      ${offer.sellerName ? `البائع: ${escapeHtml(offer.sellerName)} · ` : ''}النطاق: ${escapeHtml(offer.region || 'كل المحافظات')}
                    </div>
                  </div>
                  <div style="text-align:left">
                    <div class="mobile-offer-price tabular-nums">
                      ${typeof cash === 'number' && cash > 0 ? currencyFmt.format(cash) : '<span class="state-warn">غير متاح</span>'}
                    </div>
                    <div style="font-size:0.72rem;color:var(--text-muted)">${verified.includes(offer) ? 'سعر الكاش' : 'قراءة تاريخية — ليست سعرًا حاليًا'}</div>
                  </div>
                </div>

                <div class="mobile-offer-grid">
                  <div>
                    <span>الشحن: </span>
                    <strong class="tabular-nums">${
                      offer.shippingKnown === false || ship === null || ship === undefined
                        ? 'يُحسب عند المتجر'
                        : ship === 0
                          ? 'مجاني (0 ج.م)'
                          : currencyFmt.format(ship)
                    }</strong>
                  </div>
                  <div>
                    <span>${totalKnown !== null ? 'الإجمالي شامل الشحن: ' : 'ملاحظة السعر: '}</span>
                    <strong class="tabular-nums">${
                      totalKnown !== null ? currencyFmt.format(totalKnown) : 'سعر كاش (قبل الشحن)'
                    }</strong>
                  </div>
                  <div>
                    <span>الحالة: </span>
                    ${formatOfferAvailabilityLabel(offer)}
                  </div>
                  <div>
                    <span>آخر تحقق: </span>
                    <strong class="tabular-nums">${offer.checkedAt ? formatDateAr(offer.checkedAt) : '—'}</strong>
                  </div>
                </div>

                ${
                  extraNotes.length > 0
                    ? `<div style="font-size:0.76rem;color:var(--text-secondary)">ملاحظات منفصلة: ${extraNotes.map(escapeHtml).join(' · ')}</div>`
                    : ''
                }

                <div>
                  ${
                    safeHref
                      ? `<a href="${escapeHtml(safeHref)}" target="_blank" rel="${getOutboundRel(safeHref, offer.merchantId)}" data-outbound-retailer="${escapeHtml(offer.retailer)}" data-offer-type="direct" data-product-category="${escapeHtml(product.category || '')}" class="btn-primary" style="width:100%" title="${verified.includes(offer) ? 'شراء مباشر من' : 'تحقق من السعر والتوفر لدى'} ${escapeHtml(offer.retailer)}">
                          ${verified.includes(offer) ? '🛒 اذهب لصفحة المنتج في' : 'تحقق من السعر الحالي لدى'} ${escapeHtml(offer.retailer)} ↗
                        </a>`
                      : '<span style="color:var(--text-muted);font-size:0.82rem">رابط غير متاح</span>'
                  }
                </div>
              </article>
            `;
          })
          .join('')}
      </div>

      <!-- Desktop 6-Column Offers Table (> 768px) — fits cleanly within 1200px container -->
      <div class="table-container desktop-offers-table">
        <table class="data-table">
          <thead>
            <tr>
              <th>المتجر / البائع</th>
              <th>السعر النقدي (قبل الشحن)</th>
              <th>الشحن</th>
              <th>التوفر وحالة المصدر</th>
              <th>آخر تحقق</th>
              <th>رابط العرض المباشر</th>
            </tr>
          </thead>
          <tbody>
            ${sortedDirectOffers
              .map(offer => {
                const cash = offer.cashPrice ?? offer.price;
                const ship = offer.shippingCost;
                const totalKnown =
                  typeof cash === 'number' && typeof ship === 'number' ? cash + ship : null;
                const freshness = evaluateOfferFreshness(offer);
                const isInStock = verified.includes(offer);
                const safeHref = offer.ambiguous || offer.isStale || offer.deadUrlRemoved ? null : getSafeOutboundHref(offer.url, offer.merchantId);

                const extraNotes = [];
                if (offer.installmentMonthly && offer.installmentMonths) {
                  extraNotes.push(
                    `تقسيط: ${currencyFmt.format(offer.installmentMonthly)} × ${offer.installmentMonths} شهر`
                  );
                }
                if (offer.couponCode) {
                  extraNotes.push(
                    `كوبون: ${offer.couponCode} (خصم ${offer.couponDiscountEgp ? currencyFmt.format(offer.couponDiscountEgp) : ''})`
                  );
                }

                return `
                  <tr>
                    <td>
                      <strong>${escapeHtml(offer.retailer)}</strong>
                      <div style="margin-top:0.2rem">${renderWarrantyBadgeHtml(offer)}</div>
                      ${
                        offer.sellerName
                          ? `<div style="font-size:0.76rem;color:var(--text-muted)">البائع: ${escapeHtml(offer.sellerName)}</div>`
                          : ''
                      }
                      <div style="font-size:0.76rem;color:var(--text-muted);margin-top:0.15rem">${escapeHtml(offer.region || 'كل المحافظات')}</div>
                    </td>
                    <td class="tabular-nums" style="font-weight:700;font-size:1.02rem">
                      ${typeof cash === 'number' && cash > 0 ? currencyFmt.format(cash) : '<span class="state-warn">السعر غير متاح</span>'}
                      ${isInStock ? '' : '<div style="font-size:0.72rem;color:var(--text-muted)">قراءة تاريخية — ليست سعرًا حاليًا</div>'}
                      ${extraNotes.length > 0 ? `<div style="font-size:0.74rem;font-weight:400;color:var(--text-secondary);margin-top:0.2rem">${extraNotes.map(escapeHtml).join('<br>')}</div>` : ''}
                    </td>
                    <td class="tabular-nums" style="font-size:0.84rem">
                      ${
                        offer.shippingKnown === false || ship === null || ship === undefined
                          ? '<span style="color:var(--text-muted)">الشحن: عند المتجر</span>'
                          : ship === 0
                            ? '<span class="state-ok">شحن مجاني</span>'
                            : `شحن: ${currencyFmt.format(ship)}`
                      }
                      ${
                        totalKnown !== null
                          ? `<div style="font-weight:700;margin-top:0.18rem">الإجمالي: ${currencyFmt.format(totalKnown)}</div>`
                          : ''
                      }
                    </td>
                    <td>
                      ${formatOfferAvailabilityLabel(offer)}
                      ${
                        !freshness.isFreshVerified
                          ? `<div style="font-size:0.74rem;color:var(--status-warn);margin-top:0.18rem">سعر مرجعي فقط، تأكد من النسخة والسعر لدى المتجر</div>`
                          : ''
                      }
                    </td>
                    <td class="tabular-nums" style="font-size:0.8rem">
                      ${offer.checkedAt ? formatDateAr(offer.checkedAt) : 'غير محدد'}
                    </td>
                    <td>
                      ${
                        safeHref
                          ? `<a href="${escapeHtml(safeHref)}" target="_blank" rel="${getOutboundRel(safeHref)}" data-outbound-retailer="${escapeHtml(offer.retailer)}" data-offer-type="direct" data-product-category="${escapeHtml(product.category || '')}" class="btn-primary-sm" style="text-decoration:none" title="${isInStock ? 'شراء مباشر من متجر' : 'عرض صفحة المتجر'} ${escapeHtml(offer.retailer)}">${isInStock ? `شراء من ${escapeHtml(offer.retailer)} ↗` : `عرض المتجر ↗`}</a>`
                          : '<span style="color:var(--text-muted);font-size:0.82rem">رابط غير متاح</span>'
                      }
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `
    }

    ${
      searchShortcuts.length > 0
        ? `
      <h2 style="font-size:1.12rem;margin-top:1.5rem;margin-bottom:0.4rem">2. روابط بحث سريع في المتاجر الرسمية (Store Search Shortcuts)</h2>
      <p style="font-size:0.84rem;color:var(--text-secondary);margin-top:0;margin-bottom:0.85rem">
        هذه الروابط تفتح صفحة البحث عن «${escapeHtml(product.name)}» داخل المتجر الرسمي للتحقق اليدوي من السعر الآن، ولا تُحتسب ضمن أسعار المقارنة النقدية المؤكدة.
      </p>
      <div class="store-search-links-grid">
        ${searchShortcuts
          .map(shortcut => {
            const safeHref = getSafeOutboundHref(shortcut.url);
            return `
              <div class="store-search-link-card">
                <div>
                  <strong style="font-size:0.9rem;display:block">${escapeHtml(shortcut.retailer)}</strong>
                  <span style="font-size:0.75rem;color:var(--text-muted)">رابط بحث في المتجر · تحقق من السعر الآن</span>
                </div>
                ${
                  safeHref
                    ? `<a href="${escapeHtml(safeHref)}" target="_blank" rel="${getOutboundRel(safeHref)}" data-outbound-retailer="${escapeHtml(shortcut.retailer)}" data-offer-type="search_shortcut" data-product-category="${escapeHtml(product.category || '')}" class="btn-outline" style="min-height:44px;padding:0.35rem 0.75rem;font-size:0.8rem">
                        🔍 ابحث في ${escapeHtml(shortcut.retailer)} ↗
                      </a>`
                    : ''
                }
              </div>
            `;
          })
          .join('')}
      </div>
      ${
        searchShortcuts.some(sc => isAmazonEgyptUrl(sc.url))
          ? `<p class="pdp-affiliate-note" style="font-size:0.8rem;color:var(--text-secondary);margin:0.75rem 0 0;line-height:1.7;padding:0.6rem 0.85rem;background:var(--bg-subtle);border:1px solid var(--border-hairline);border-radius:var(--radius-sm)">
        ${escapeHtml(affiliateDisclosure.ar)} <span lang="en" dir="ltr">${escapeHtml(affiliateDisclosure.en)}</span>
      </p>`
          : ''
      }
    `
        : ''
    }

    <h2 style="font-size:1.15rem;margin-top:1.5rem;margin-bottom:0.75rem">3. سجل تغير الأسعار النقدية الموثقة</h2>
    <div id="pdp-price-history-container">${renderPriceHistorySection(allHistoryRows)}</div>

    <section class="pdp-report-box form-card" aria-label="الإبلاغ عن سعر أو رابط غير مطابق">
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.65rem">
        <div>
          <strong style="font-size:0.92rem">لاحظت سعرًا مختلفًا لدى المتجر أو رابطًا لا يعمل؟</strong>
          <div style="font-size:0.8rem;color:var(--text-secondary)">ساعدنا في الحفاظ على دقة الأسعار اليومية في مصر — بلاغك يُراجع فورًا.</div>
        </div>
        <button type="button" id="pdp-report-toggle-btn" class="btn-outline" style="min-height:44px;font-size:0.84rem">🚩 بلّغ عن سعر أو رابط غير مطابق</button>
      </div>
      <form id="pdp-report-form" class="hidden" style="margin-top:0.85rem;display:grid;gap:0.65rem">
        <label style="font-size:0.84rem;font-weight:700">
          نوع الملاحظة:
          <select id="pdp-report-reason" class="filter-select" style="margin-top:0.3rem;width:100%">
            <option value="price_mismatch">السعر في المتجر تغيّر عن المعروض</option>
            <option value="out_of_stock">المنتج نفد من المخزون لدى المتجر</option>
            <option value="wrong_link">الرابط يفتح منتجًا أو نسخة مختلفة</option>
            <option value="warranty_note">ملاحظة حول الضمان أو المواصفات</option>
          </select>
        </label>
        <label style="font-size:0.84rem;font-weight:700">
          تفاصيل مختصرة (اختياري):
          <input id="pdp-report-note" type="text" maxlength="220" class="filter-select" style="margin-top:0.3rem;width:100%" placeholder="مثال: السعر الآن 24,500 ج.م في B.TECH">
        </label>
        <div style="display:flex;flex-wrap:wrap;gap:0.55rem;align-items:center">
          <button type="submit" class="btn-primary" style="min-height:44px;font-size:0.84rem">تسجيل البلاغ</button>
          <span id="pdp-report-feedback" role="status" style="font-size:0.84rem;color:var(--accent-primary);font-weight:700"></span>
        </div>
      </form>
    </section>

    ${
      budgetAlternatives.length > 0
        ? `
      <section class="pdp-alternatives-section" aria-labelledby="pdp-alternatives-heading">
        <h2 id="pdp-alternatives-heading" style="font-size:1.15rem;margin:1.65rem 0 0.75rem">4. بدائل متوافقة متاحة الآن${productTypeLabelAr ? ` (${escapeHtml(productTypeLabelAr)})` : ''} في نفس الميزانية</h2>
        <div class="pdp-alternatives-grid">
          ${budgetAlternatives
            .map(alt => {
              const altKey = alt.product.variantKey || alt.product.id;
              const altImg = getProductPrimaryImage(alt.product);
              return `
                <a href="${productPath(altKey)}" class="pdp-alt-card">
                  ${
                    altImg
                      ? `<img src="${escapeHtml(altImg)}" alt="${escapeHtml(alt.product.name)}" class="pdp-alt-thumb" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="64" height="64" onerror="this.style.display='none'">`
                      : ''
                  }
                  <div style="min-width:0;flex:1">
                    <div class="pdp-alt-title">${escapeHtml(alt.product.name)}</div>
                    <div class="pdp-alt-meta tabular-nums">
                      <strong>${currencyFmt.format(alt.low)}</strong>
                      <span>· ${alt.stores >= 2 ? `مقارنة ${alt.stores} متاجر` : 'متجر واحد متاح الآن'}</span>
                    </div>
                  </div>
                </a>
              `;
            })
            .join('')}
        </div>
      </section>
    `
        : ''
    }
  `;

  const watchBtn = container.querySelector('#pdp-watch-btn');
  if (watchBtn) {
    watchBtn.addEventListener('click', () => toggleWatchProduct(product));
  }

  const compareBtn = container.querySelector('#pdp-compare-btn');
  if (compareBtn) {
    compareBtn.addEventListener('click', () => toggleCompareProduct(product));
  }

  const reportToggleBtn = container.querySelector('#pdp-report-toggle-btn');
  const reportForm = container.querySelector('#pdp-report-form');
  const reportFeedback = container.querySelector('#pdp-report-feedback');
  if (reportToggleBtn && reportForm) {
    reportToggleBtn.addEventListener('click', () => {
      reportForm.classList.toggle('hidden');
    });
    reportForm.addEventListener('submit', e => {
      e.preventDefault();
      const reason = container.querySelector('#pdp-report-reason')?.value || 'price_mismatch';
      const note = (container.querySelector('#pdp-report-note')?.value || '').trim().slice(0, 220);
      try {
        const key = 'pricehub_user_reports_v1';
        const prev = JSON.parse(localStorage.getItem(key) || '[]');
        prev.unshift({
          productId: product.pageId || product.id || product.name,
          reason,
          note,
          ts: new Date().toISOString()
        });
        localStorage.setItem(key, JSON.stringify(prev.slice(0, 30)));
      } catch {
        // Ignore storage quota
      }
      trackPriceHubEvent('price_issue_report', {
        product_category: product.category || 'unknown',
        reason
      });
      if (reportFeedback) {
        reportFeedback.textContent = '✓ شكرًا لك! تم تسجيل ملاحظتك بنجاح لمراجعتها في التحديث القادم.';
      }
      reportForm.reset();
    });
  }

  const mainPhotoEl = container.querySelector('#pdp-main-photo');
  if (mainPhotoEl) {
    const thumbBtns = container.querySelectorAll('.pdp-thumb-btn');
    for (const tb of thumbBtns) {
      tb.addEventListener('click', () => {
        const nextSrc = tb.dataset.pdpImg;
        if (!nextSrc) return;
        mainPhotoEl.src = nextSrc;
        thumbBtns.forEach(b => b.classList.toggle('active', b === tb));
      });
    }
  }

  // Lazy-load per-product detail JSON (/data/products/<pageId>.json) for full priceHistory & gallery images
  // when catalog was loaded via lightweight catalog-index.json
  if (!product._detailsLoaded && product.pageId) {
    product._detailsLoaded = true;
    const buildVer =
      document.querySelector('meta[name="pricehub-build"]')?.getAttribute('content')?.trim() || '';
    const vQuery = buildVer ? `?v=${encodeURIComponent(buildVer)}` : '';
    fetch(appPath(`/data/products/${encodeURIComponent(product.pageId)}.json${vQuery}`), { cache: 'no-cache' })
      .then(r => (r.ok ? r.json() : null))
      .then(detail => {
        if (!detail || typeof detail !== 'object') return;
        if (Array.isArray(detail.images) && detail.images.length > 0) {
          product.images = detail.images;
        }
        const detailOfferMap = new Map(
          (detail.offers || []).map(o => [`${o.merchantId || ''}::${o.offerId || ''}`, o])
        );
        const hydratedHistory = [];
        for (const off of product.offers || []) {
          const match = detailOfferMap.get(`${off.merchantId || ''}::${off.offerId || ''}`);
          if (match) {
            if (Array.isArray(match.priceHistory)) off.priceHistory = match.priceHistory;
            if (Array.isArray(match.images)) off.images = match.images;
            if (match.shippingNote) off.shippingNote = match.shippingNote;
            if (match.staleReason) off.staleReason = match.staleReason;
            if (match.sku) off.sku = match.sku;
          }
          for (const h of off.priceHistory || []) {
            if (typeof h.cashPrice === 'number' && h.cashPrice > 0) {
              hydratedHistory.push({
                retailer: off.retailer,
                cashPrice: h.cashPrice,
                checkedAt: h.checkedAt,
                availability: h.availability || 'in_stock'
              });
            }
          }
        }
        if (hydratedHistory.length > 0) {
          hydratedHistory.sort((a, b) => new Date(b.checkedAt).getTime() - new Date(a.checkedAt).getTime());
          const histBox = container.querySelector('#pdp-price-history-container');
          if (histBox) {
            histBox.innerHTML = renderPriceHistorySection(hydratedHistory);
          }
          const statValues = container.querySelectorAll('.stats-grid .stat-value');
          if (statValues[3]) statValues[3].textContent = String(hydratedHistory.length);
        }
      })
      .catch(() => {
        // Silent graceful fallback — summary data already rendered
      });
  }
}

function renderPriceHistorySection(historyRows) {
  const analysis = analyzePriceHistory(historyRows || []);
  const validRows = analysis.validRows;

  if (validRows.length === 0) {
    return `
      <div class="state-box">
        <p>لا توجد قراءات سعرية مؤرخة صالحة لهذه النسخة حتى الآن.</p>
      </div>
    `;
  }

  const prices = validRows.map(r => r.cashPrice);
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const distinctDays = analysis.distinctDays;

  // Group series by retailer so cross-store readings are NEVER falsely connected as one line
  const seriesByRetailer = new Map();
  for (const row of validRows) {
    const key = row.retailer || 'متجر';
    if (!seriesByRetailer.has(key)) seriesByRetailer.set(key, []);
    seriesByRetailer.get(key).push(row);
  }
  const palette = ['#065f46', '#0284c7', '#b45309', '#7c3aed', '#be123c'];
  const retailers = [...seriesByRetailer.keys()];
  const hasMultiDaySeries = analysis.mode === 'time_series';

  let chartMarkup = '';
  if (!hasMultiDaySeries) {
    // Per-store comparison bars (honest — NEVER falsely connect different stores as one historical trend!)
    const latestPerRetailer = retailers
      .map(ret => {
        const list = seriesByRetailer.get(ret);
        const latest = list[list.length - 1];
        return {
          retailer: ret,
          cashPrice: latest.cashPrice,
          checkedAt: latest.checkedAt,
          availability: latest.availability
        };
      })
      .sort((a, b) => a.cashPrice - b.cashPrice);
    const barMax = Math.max(...latestPerRetailer.map(x => x.cashPrice), 1);
    const oldestDateLabel = dateFmt.format(new Date(validRows[0].checkedAt));
    const latestDateLabel = dateFmt.format(new Date(validRows[validRows.length - 1].checkedAt));
    const chartModeAttr =
      analysis.mode === 'single_observation'
        ? 'single-observation'
        : analysis.mode === 'multi_date_cross_store'
          ? 'multi-date-store-comparison'
          : 'same-day-cross-store';
    const headerRangeHtml =
      analysis.mode === 'single_observation'
        ? `<span>قراءة سعرية وحيدة مسجلة بتاريخ <strong class="tabular-nums">${escapeHtml(latestDateLabel)}</strong></span>`
        : analysis.mode === 'multi_date_cross_store'
          ? `<span>قراءات منفصلة بين المتاجر خلال: <strong class="tabular-nums">${escapeHtml(oldestDateLabel)}</strong> – <strong class="tabular-nums">${escapeHtml(latestDateLabel)}</strong></span>`
          : `<span>فروق الأسعار بين المتاجر في نفس يوم الرصد (<strong class="tabular-nums">${escapeHtml(latestDateLabel)}</strong>)</span>`;
    const honestyNoteText =
      analysis.mode === 'single_observation'
        ? 'تم تسجيل قراءة سعرية واحدة فقط حتى الآن؛ سيظهر المنحنى الزمني لتغير السعر تلقائيًا عند تسجيل قراءات على أكثر من يوم لنفس المتجر.'
        : analysis.mode === 'multi_date_cross_store'
          ? `القراءات المسجلة تغطي ${distinctDays.length} تواريخ مختلفة (قراءة واحدة لكل متجر)، لذلك تُعرض كمقارنة منفصلة بين المتاجر وليست منحنى تغير تاريخي لمتجر واحد.`
          : 'هذه قراءات لمتاجر مختلفة في نفس يوم الرصد — تمثل فروق الأسعار بين المتاجر وليست تغيرًا تاريخيًا عبر الأيام.';
    chartMarkup = `
      <div class="history-chart-box" data-chart-mode="${chartModeAttr}">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;font-size:0.84rem;color:var(--text-secondary);margin-bottom:0.6rem">
          ${headerRangeHtml}
          <span>النطاق: <strong class="tabular-nums">${currencyFmt.format(minP)}</strong> – <strong class="tabular-nums">${currencyFmt.format(maxP)}</strong></span>
        </div>
        <p style="margin:0 0 0.75rem 0;font-size:0.8rem;color:var(--text-muted)">
          ${escapeHtml(honestyNoteText)}
        </p>
        <div class="cross-store-bars">
          ${latestPerRetailer
            .map((row, idx) => {
              const pct = Math.max(18, Math.round((row.cashPrice / barMax) * 100));
              const rowDate = dateFmt.format(new Date(row.checkedAt));
              const availTag = row.availability === 'in_stock' ? 'متوفر' : 'غير متوفر';
              return `
                <div class="cross-store-bar-row">
                  <div>
                    <strong>${escapeHtml(row.retailer)}</strong>
                    <div style="font-size:0.74rem;color:var(--text-muted)">${escapeHtml(rowDate)} · ${availTag}</div>
                  </div>
                  <div class="cross-store-bar-track" aria-hidden="true">
                    <div class="cross-store-bar-fill" style="width:${pct}%;background:${palette[idx % palette.length]}"></div>
                  </div>
                  <span class="tabular-nums" style="font-weight:700;text-align:left">${currencyFmt.format(row.cashPrice)}</span>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  } else {
    // True timestamp-proportional multi-series SVG chart (same retailer observed across multiple distinct days)
    const width = 760;
    const height = 210;
    const padLeft = 72;
    const padRight = 24;
    const padTop = 20;
    const padBottom = 34;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const minTs = validRows[0].ts;
    const maxTs = validRows[validRows.length - 1].ts;
    const tsSpan = Math.max(maxTs - minTs, 1);
    const pricePad = Math.max((maxP - minP) * 0.12, 250);
    const yMin = Math.max(0, minP - pricePad);
    const yMax = maxP + pricePad;
    const ySpan = Math.max(yMax - yMin, 1);

    const xOf = ts => padLeft + ((ts - minTs) / tsSpan) * plotW;
    const yOf = price => padTop + plotH - ((price - yMin) / ySpan) * plotH;

    const yTicks = [yMin, (yMin + yMax) / 2, yMax];
    const shortDateFmt = new Intl.DateTimeFormat('ar-EG', { month: 'short', day: 'numeric', timeZone: 'Africa/Cairo' });

    const seriesSvg = retailers
      .map((ret, rIdx) => {
        const color = palette[rIdx % palette.length];
        const pts = seriesByRetailer.get(ret);
        const linePoints = pts.map(pt => `${xOf(pt.ts).toFixed(1)},${yOf(pt.cashPrice).toFixed(1)}`).join(' ');
        return `
          ${pts.length >= 2 ? `<polyline fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round" points="${linePoints}" />` : ''}
          ${pts
            .map(
              pt =>
                `<circle cx="${xOf(pt.ts).toFixed(1)}" cy="${yOf(pt.cashPrice).toFixed(1)}" r="4.5" fill="${color}" stroke="#ffffff" stroke-width="1.5"><title>${escapeHtml(ret)}: ${currencyFmt.format(pt.cashPrice)} (${escapeHtml(shortDateFmt.format(new Date(pt.ts)))})</title></circle>`
            )
            .join('')}
        `;
      })
      .join('');

    chartMarkup = `
      <div class="history-chart-box" data-chart-mode="time-series">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;font-size:0.84rem;color:var(--text-secondary);margin-bottom:0.5rem">
          <span>سجل تاريخي لتغير السعر عبر <strong class="tabular-nums">${distinctDays.length}</strong> أيام · أدنى قراءة: <strong class="tabular-nums">${currencyFmt.format(minP)}</strong></span>
          <span>أعلى قراءة مسجلة: <strong class="tabular-nums">${currencyFmt.format(maxP)}</strong></span>
        </div>
        <div class="price-chart-legend">
          ${retailers
            .map(
              (ret, idx) =>
                `<span class="price-chart-legend-item"><span class="price-chart-swatch" style="background:${palette[idx % palette.length]}"></span>${escapeHtml(ret)}</span>`
            )
            .join('')}
        </div>
        <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;max-height:220px;background:var(--bg-canvas);border-radius:var(--radius-sm);border:1px solid var(--border-hairline)" role="img" aria-label="رسم بياني زمني لتاريخ السعر النقدي حسب المتجر">
          ${yTicks
            .map(val => {
              const y = yOf(val).toFixed(1);
              return `
                <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="4 4" />
                <text x="${padLeft - 8}" y="${Number(y) + 4}" text-anchor="end" font-size="11" fill="#475569">${Math.round(val).toLocaleString('en-US')}</text>
              `;
            })
            .join('')}
          <text x="${padLeft}" y="${height - 10}" text-anchor="start" font-size="11" fill="#475569">${escapeHtml(shortDateFmt.format(new Date(minTs)))}</text>
          <text x="${width - padRight}" y="${height - 10}" text-anchor="end" font-size="11" fill="#475569">${escapeHtml(shortDateFmt.format(new Date(maxTs)))}</text>
          ${seriesSvg}
        </svg>
      </div>
    `;
  }

  // Strictly iterate validated rows (newest first) so blank/invalid/future dates NEVER appear in the table!
  const tableRowsDesc = [...validRows].reverse();

  return `
    ${chartMarkup}

    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>المتجر</th>
            <th>السعر النقدي المسجل</th>
            <th>حالة التوفر وقت القراءة</th>
            <th>توقيت الرصد الفعلي</th>
          </tr>
        </thead>
        <tbody>
          ${tableRowsDesc
            .map(
              r => `
            <tr>
              <td><strong>${escapeHtml(r.retailer)}</strong></td>
              <td class="tabular-nums">${currencyFmt.format(r.cashPrice)}</td>
              <td>${r.availability === 'in_stock' ? '<span class="state-ok">متوفر</span>' : '<span class="state-warn">غير متوفر</span>'}</td>
              <td class="tabular-nums">${escapeHtml(dateFmt.format(new Date(r.ts)))}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderCompareView(container) {
  setDocumentMeta(
    'مقارنة المنتجات والمواصفات والأسعار النقدية',
    'قارن جنباً إلى جنب بين منتجين إلى 4 منتجات في السعر النقدي الموثق، المتاجر المتاحة، المواصفات، والضمان في مصر.'
  );

  const selectedKeys = state.compareList.slice(0, 4);
  const comparedProducts = selectedKeys
    .map(k => state.catalog.find(p => (p.variantKey || p.id || p.name) === k))
    .filter(Boolean);

  const availableOptions = state.catalog
    .filter(p => !selectedKeys.includes(p.variantKey || p.id || p.name))
    .slice(0, 120);

  const categoriesSet = new Set(comparedProducts.map(p => p.category || 'phones'));
  const hasMixedCategories = categoriesSet.size > 1;

  // Determine lowest price among compared products
  const priceEntries = comparedProducts
    .map(p => ({
      key: p.variantKey || p.id || p.name,
      price: getLowestAvailableCashPrice(p)
    }))
    .filter(x => typeof x.price === 'number');

  const overallLowestPrice = priceEntries.length > 0 ? Math.min(...priceEntries.map(x => x.price)) : null;

  const comparisonRows = [
    {
      id: 'price',
      label: 'أقل سعر نقدي مباشر (كاش)',
      getValue: p => {
        const pr = getLowestAvailableCashPrice(p);
        return typeof pr === 'number' ? currencyFmt.format(pr) : 'بانتظار عرض مباشر';
      },
      getRaw: p => getLowestAvailableCashPrice(p)
    },
    {
      id: 'price_diff',
      label: 'الفرق عن الأرخص في المقارنة',
      getValue: p => {
        const pr = getLowestAvailableCashPrice(p);
        if (typeof pr !== 'number' || typeof overallLowestPrice !== 'number') return '—';
        const diff = pr - overallLowestPrice;
        return diff === 0 ? '★ الأرخص نقدًا' : `+ ${currencyFmt.format(diff)}`;
      },
      getRaw: p => {
        const pr = getLowestAvailableCashPrice(p);
        return typeof pr === 'number' && typeof overallLowestPrice === 'number' ? pr - overallLowestPrice : null;
      }
    },
    {
      id: 'best_merchant',
      label: 'أفضل متجر بعرض مباشر + الشحن',
      getValue: p => {
        const { directOffers } = splitProductOffers(p);
        const best = currentOffers(directOffers)[0];
        if (!best) return 'لا يوجد عرض حديث متاح';
        const ship = typeof best.shippingCost === 'number'
          ? (best.shippingCost === 0 ? 'شحن مجاني' : `شحن ${currencyFmt.format(best.shippingCost)}`)
          : (best.shippingNote || 'حسب المحافظة');
        return `${best.retailer} (${ship})`;
      },
      getRaw: p => {
        const { directOffers } = splitProductOffers(p);
        return currentOffers(directOffers)[0]?.retailer || '';
      }
    },
    {
      id: 'direct_count',
      label: 'عروض الشراء المباشر الموثقة',
      getValue: p => {
        const { directOffers } = splitProductOffers(p);
        return `${directOffers.length} عرض مباشر`;
      },
      getRaw: p => splitProductOffers(p).directOffers.length
    },
    {
      id: 'search_count',
      label: 'روابط البحث السريع بالمتاجر',
      getValue: p => {
        const { searchShortcuts } = splitProductOffers(p);
        return `${searchShortcuts.length} متجر`;
      },
      getRaw: p => splitProductOffers(p).searchShortcuts.length
    },
    {
      id: 'category',
      label: 'الفئة',
      getValue: p => CATEGORY_LABELS[p.category] || p.category || 'موبايلات',
      getRaw: p => p.category || 'phones'
    },
    {
      id: 'brand_model',
      label: 'العلامة والموديل',
      getValue: p => `${p.brand || '—'} · ${p.model || p.name || '—'}`,
      getRaw: p => `${p.brand || ''}:${p.model || ''}`
    },
    {
      id: 'storage',
      label: 'سعة التخزين',
      getValue: p => p.storage || 'غير محدد / لا ينطبق',
      getRaw: p => p.storage || ''
    },
    {
      id: 'ram',
      label: 'الذاكرة العشوائية (RAM)',
      getValue: p => p.ram || 'غير محدد / لا ينطبق',
      getRaw: p => p.ram || ''
    },
    {
      id: 'condition_warranty',
      label: 'الحالة والضمان',
      getValue: p => `${CONDITION_LABELS[p.condition] || 'حالة غير محددة'} · ${WARRANTY_LABELS[p.warranty] || 'ضمان غير محدد'}`,
      getRaw: p => `${p.condition || 'new'}:${p.warranty || 'local_official'}`
    },
    {
      id: 'performance_tier',
      label: 'مؤشر فئة الأداء (الهاردوير)',
      getValue: p => {
        const ev = evaluateProductPerformance(p);
        return `${ev.tierLabelAr} (${ev.score}/100)`;
      },
      getRaw: p => evaluateProductPerformance(p).score
    },
    {
      id: 'benchmark_verify',
      label: 'مراجعات ومقارنات عالمية مستقلة',
      getValue: p => {
        const ev = evaluateProductPerformance(p);
        return `تحقق على ${ev.benchmarkSource}`;
      },
      getHtml: p => {
        const ev = evaluateProductPerformance(p);
        return `<a href="${escapeHtml(ev.benchmarkUrl)}" target="_blank" rel="noopener noreferrer" class="pdp-decision-link">مراجعة ${escapeHtml(ev.benchmarkSource)} ↗</a>`;
      },
      getRaw: p => evaluateProductPerformance(p).benchmarkUrl
    },
    {
      id: 'egypt_service',
      label: 'الوكيل ومراكز الصيانة في مصر',
      getValue: p => getBrandServiceInfo(p.brand).serviceLabelAr,
      getRaw: p => getBrandServiceInfo(p.brand).serviceTier
    },
    {
      id: 'egypt_parts',
      label: 'توافر قطع الغيار في مصر',
      getValue: p => getBrandServiceInfo(p.brand).partsLabelAr,
      getRaw: p => getBrandServiceInfo(p.brand).partsTier
    },
    {
      id: 'installment_calc',
      label: 'حاسبة الكاش مقابل التقسيط',
      getValue: p => {
        const pr = getLowestAvailableCashPrice(p);
        return typeof pr === 'number' ? `احسب تقسيط ${currencyFmt.format(pr)}` : 'افتح الحاسبة';
      },
      getHtml: p => {
        const pr = getLowestAvailableCashPrice(p);
        const href =
          typeof pr === 'number'
            ? appPath(`/tools/cash-vs-installment?cash=${Math.round(pr)}&name=${encodeURIComponent(p.name)}`)
            : appPath('/tools/cash-vs-installment');
        return `<a href="${escapeHtml(href)}" data-static-page="true" class="pdp-decision-link">احسب التقسيط لهذا السعر ←</a>`;
      },
      getRaw: p => getLowestAvailableCashPrice(p) || 0
    },
    {
      id: 'latest_check',
      label: 'آخر تحقق من السعر المباشر',
      getValue: p => {
        const { directOffers } = splitProductOffers(p);
        const ts = directOffers
          .map(o => Date.parse(o.checkedAt || ''))
          .filter(n => Number.isFinite(n))
          .sort((a, b) => b - a)[0];
        return ts ? dateFmt.format(new Date(ts)) : '—';
      },
      getRaw: p => getProductLatestTimestamp(p)
    }
  ];

  const visibleRows = state.compareDiffOnly && comparedProducts.length >= 2
    ? comparisonRows.filter(row => {
        const firstVal = String(row.getRaw(comparedProducts[0]) ?? '');
        return comparedProducts.some(p => String(row.getRaw(p) ?? '') !== firstVal);
      })
    : comparisonRows;

  container.innerHTML = `
    <section class="hero-section">
      <div class="hero-kicker">مقارنة حقيقية للسعر النقدي الموثق والمواصفات · حتى 4 منتجات</div>
      <h1 class="hero-title">مقارنة المنتجات جنباً إلى جنب (${comparedProducts.length} / 4)</h1>
      <p class="hero-subtitle">
        قارن بين منتجين إلى 4 منتجات في أقل سعر نقدي مباشر (بدون خلط مع روابط البحث أو الأسعار التقديرية)، وتكلفة الشحن، وسعة التخزين، والضمان، وتوقيت آخر رصد.
      </p>

      <div style="display:flex;flex-wrap:wrap;gap:0.65rem;align-items:center;margin-top:0.75rem">
        <select id="compare-add-select" class="filter-select" style="flex:1;min-width:210px;max-width:440px" aria-label="اختر منتجًا لإضافته للمقارنة">
          <option value="">+ اختر منتجًا من الكتالوج لإضافته إلى المقارنة...</option>
          ${availableOptions
            .map(p => {
              const k = p.variantKey || p.id || p.name;
              const pr = getLowestAvailableCashPrice(p);
              return `<option value="${escapeHtml(k)}">${escapeHtml(p.name)} (${typeof pr === 'number' ? currencyFmt.format(pr) : 'بانتظار السعر'})</option>`;
            })
            .join('')}
        </select>
        <button type="button" id="compare-add-btn" class="btn-primary" ${comparedProducts.length >= 4 ? 'disabled' : ''}>
          + أضف للمقارنة
        </button>
        ${
          comparedProducts.length >= 2
            ? `
          <label style="display:inline-flex;align-items:center;gap:0.4rem;font-size:0.86rem;font-weight:700;cursor:pointer;padding:0.4rem 0.7rem;background:var(--bg-subtle);border:1px solid var(--border-subtle);border-radius:var(--radius-sm)">
            <input type="checkbox" id="compare-diff-toggle" ${state.compareDiffOnly ? 'checked' : ''}>
            إظهار الاختلافات فقط
          </label>
        `
            : ''
        }
        ${
          comparedProducts.length > 0
            ? `<button type="button" id="compare-clear-all-btn" class="btn-outline" style="min-height:42px">مسح القائمة</button>`
            : ''
        }
      </div>
    </section>

    ${
      hasMixedCategories
        ? `
      <div class="alert-banner" style="background:var(--warn-soft);border-color:#fde68a">
        <div>
          <strong style="color:var(--warn-text)">⚠️ تنبيه اختلاف الفئات:</strong>
          <span style="font-size:0.88rem">المنتجات المختارة تنتمي إلى فئات مختلفة (${Array.from(categoriesSet).map(c => CATEGORY_LABELS[c] || c).join('، ')}). للحصول على مقارنة مواصفات دقيقة يفضل اختيار منتجات من نفس الفئة.</span>
        </div>
      </div>
    `
        : ''
    }

    ${
      comparedProducts.length < 2
        ? `
      <div class="state-box">
        <h2 style="margin-top:0">${comparedProducts.length === 0 ? 'لم تختر أي منتجات للمقارنة بعد' : 'اختر منتجًا ثانيًا على الأقل لبدء المقارنة'}</h2>
        <p style="color:var(--text-secondary)">
          يمكنك الضغط على زر <strong>«+ قارن»</strong> في أي بطاقة منتج أو اختيار منتج من القائمة أعلاه، أو تجربة مقارنة سريعة بين أشهر منتجين متوفرين الآن:
        </p>
        <div style="display:flex;gap:0.65rem;justify-content:center;flex-wrap:wrap;margin-top:0.85rem">
          <button type="button" id="compare-autofill-sample-btn" class="btn-primary">⚡ أضف أشهر منتجين للمقارنة السريعة</button>
          <a href="${appPath(`/`)}" class="btn-secondary">تصفح الكتالوج العام</a>
        </div>
      </div>
    `
        : `
      <!-- Mobile Stacked Comparison Cards (<= 768px) -->
      <div class="compare-cards-mobile" aria-label="بطاقات المقارنة للموبايل">
        ${comparedProducts
          .map(p => {
            const k = p.variantKey || p.id || p.name;
            const pr = getLowestAvailableCashPrice(p);
            const isCheapest = typeof pr === 'number' && pr === overallLowestPrice;
            const { directOffers } = splitProductOffers(p);
            const bestOffer = currentOffers(directOffers)[0];

            return `
              <article class="compare-mobile-card ${isCheapest ? 'is-cheapest' : ''}">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;margin-bottom:0.6rem">
                  <div>
                    ${isCheapest ? '<span class="state-ok" style="display:inline-block;margin-bottom:0.3rem">★ الأقل سعرًا نقديًا</span>' : ''}
                    <h2 style="margin:0;font-size:1rem;line-height:1.4">
                      <a href="${productPath(k)}" style="color:var(--text-primary);text-decoration:none">${escapeHtml(p.name)}</a>
                    </h2>
                  </div>
                  <button type="button" class="btn-outline compare-remove-item-btn" data-key="${escapeHtml(k)}" style="min-height:44px;padding:0.35rem 0.65rem;font-size:0.8rem">إزالة ✕</button>
                </div>

                <div style="display:flex;flex-direction:column;gap:0.45rem;font-size:0.84rem;border-top:1px solid var(--border-subtle);padding-top:0.6rem">
                  ${visibleRows
                    .map(
                      row => `
                    <div style="display:flex;justify-content:space-between;gap:0.6rem;padding:0.25rem 0;border-bottom:1px dashed var(--border-subtle)">
                      <span style="color:var(--text-secondary)">${escapeHtml(row.label)}:</span>
                      <strong class="tabular-nums" style="text-align:left;color:${row.id === 'price' && isCheapest ? 'var(--accent-primary)' : 'var(--text-primary)'}">${row.getHtml ? row.getHtml(p) : escapeHtml(row.getValue(p))}</strong>
                    </div>
                  `
                    )
                    .join('')}
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;margin-top:0.75rem">
                  <a href="${productPath(k)}" class="btn-secondary" style="font-size:0.82rem">صفحة المنتج</a>
                  ${
                    (() => {
                      const bestHref = bestOffer && bestOffer.url ? getSafeOutboundHref(bestOffer.url) : null;
                      return bestHref
                        ? `<a href="${escapeHtml(bestHref)}" target="_blank" rel="${getOutboundRel(bestHref)}" data-outbound-retailer="${escapeHtml(bestOffer.retailer)}" data-offer-type="direct" data-product-category="${escapeHtml(p.category || '')}" class="btn-primary" style="font-size:0.82rem">شراء من ${escapeHtml(bestOffer.retailer)} ↗</a>`
                        : `<span class="btn-outline" style="font-size:0.8rem;opacity:0.6">بلا رابط مباشر</span>`;
                    })()
                  }
                </div>
              </article>
            `;
          })
          .join('')}
      </div>

      <!-- Desktop Side-by-Side Comparison Matrix (> 768px) -->
      <div class="compare-matrix-desktop table-container" aria-label="جدول المقارنة لسطح المكتب">
        <table class="data-table">
          <thead>
            <tr>
              <th style="min-width:190px">وجه المقارنة</th>
              ${comparedProducts
                .map(p => {
                  const k = p.variantKey || p.id || p.name;
                  const pr = getLowestAvailableCashPrice(p);
                  const isCheapest = typeof pr === 'number' && pr === overallLowestPrice;
                  const imgUrl = getProductImageUrls(p)[0];
                  return `
                    <th style="min-width:220px;vertical-align:top;background:${isCheapest ? 'var(--ok-soft)' : 'var(--bg-subtle)'}">
                      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.4rem;margin-bottom:0.45rem">
                        ${isCheapest ? '<span class="state-ok">★ الأقل سعرًا</span>' : '<span class="badge-subtle">منتج مقارن</span>'}
                        <button type="button" class="btn-outline compare-remove-item-btn" data-key="${escapeHtml(k)}" style="min-height:28px;padding:0.15rem 0.5rem;font-size:0.74rem">✕ إزالة</button>
                      </div>
                      ${
                        imgUrl
                          ? `<div class="compare-photo-box"><img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.name)}" loading="lazy" referrerpolicy="no-referrer" width="90" height="90" onerror="this.parentElement.style.display='none'"></div>`
                          : ''
                      }
                      <a href="${productPath(k)}" style="color:var(--text-primary);font-size:0.95rem;font-weight:800;text-decoration:none;display:block;line-height:1.4">
                        ${escapeHtml(p.name)}
                      </a>
                    </th>
                  `;
                })
                .join('')}
            </tr>
          </thead>
          <tbody>
            ${visibleRows
              .map(
                row => `
              <tr>
                <td><strong>${escapeHtml(row.label)}</strong></td>
                ${comparedProducts
                  .map(p => {
                    const pr = getLowestAvailableCashPrice(p);
                    const isCheapest = typeof pr === 'number' && pr === overallLowestPrice;
                    const highlight = (row.id === 'price' || row.id === 'price_diff') && isCheapest;
                    return `<td class="tabular-nums" style="${highlight ? 'font-weight:800;color:var(--accent-primary);background:var(--ok-soft)' : ''}">${row.getHtml ? row.getHtml(p) : escapeHtml(row.getValue(p))}</td>`;
                  })
                  .join('')}
              </tr>
            `
              )
              .join('')}
            <tr>
              <td><strong>الإجراءات والروابط</strong></td>
              ${comparedProducts
                .map(p => {
                  const k = p.variantKey || p.id || p.name;
                  const { directOffers } = splitProductOffers(p);
                  const bestOffer = currentOffers(directOffers)[0];
                  const bestHref = bestOffer && bestOffer.url ? getSafeOutboundHref(bestOffer.url) : null;
                  return `
                    <td>
                      <div style="display:flex;flex-direction:column;gap:0.45rem">
                        <a href="${productPath(k)}" class="btn-secondary" style="font-size:0.82rem">عرض تفاصيل المنتج (${directOffers.length})</a>
                        ${
                          bestHref
                            ? `<a href="${escapeHtml(bestHref)}" target="_blank" rel="${getOutboundRel(bestHref)}" data-outbound-retailer="${escapeHtml(bestOffer.retailer)}" data-offer-type="direct" data-product-category="${escapeHtml(p.category || '')}" class="btn-primary" style="font-size:0.82rem">الذهاب لأرخص عرض (${escapeHtml(bestOffer.retailer)}) ↗</a>`
                            : ''
                        }
                      </div>
                    </td>
                  `;
                })
                .join('')}
            </tr>
          </tbody>
        </table>
      </div>
    `
    }
  `;

  const addSelect = container.querySelector('#compare-add-select');
  const addBtn = container.querySelector('#compare-add-btn');
  if (addBtn && addSelect) {
    addBtn.addEventListener('click', () => {
      const val = addSelect.value;
      if (!val) return;
      if (!state.compareList.includes(val) && state.compareList.length < 4) {
        saveCompareList([...state.compareList, val]);
        renderCompareView(container);
      }
    });
  }

  const diffToggle = container.querySelector('#compare-diff-toggle');
  if (diffToggle) {
    diffToggle.addEventListener('change', () => {
      state.compareDiffOnly = diffToggle.checked;
      renderCompareView(container);
    });
  }

  const clearBtn = container.querySelector('#compare-clear-all-btn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      saveCompareList([]);
      renderCompareView(container);
    });
  }

  const sampleBtn = container.querySelector('#compare-autofill-sample-btn');
  if (sampleBtn) {
    sampleBtn.addEventListener('click', () => {
      const candidates = state.catalog
        .filter(p => typeof getLowestAvailableCashPrice(p) === 'number')
        .slice(0, 2)
        .map(p => p.variantKey || p.id || p.name);
      if (candidates.length > 0) {
        saveCompareList(candidates);
        renderCompareView(container);
      }
    });
  }

  for (const rmBtn of container.querySelectorAll('.compare-remove-item-btn')) {
    rmBtn.addEventListener('click', () => {
      const k = rmBtn.dataset.key;
      saveCompareList(state.compareList.filter(x => x !== k));
      renderCompareView(container);
    });
  }
}

function renderWatchlistView(container) {
  setDocumentMeta(
    'قائمة المتابعة والأسعار المستهدفة',
    'تابع منتجاتك المفضلة محليًا على جهازك، حدّد السعر المستهدف بالجنيه والملاحظات الشخصية، وتحقق من الأسعار الآن أو انسخ قائمة التسوق.'
  );

  const items = Object.values(state.watchlist);
  const disc = getAffiliateDisclosure();

  container.innerHTML = `
    <section class="hero-section">
      <div class="hero-kicker">حفظ محلي على جهازك بدون حساب أو تتبع خارجي</div>
      <h1 class="hero-title">قائمة المتابعة والأسعار المستهدفة</h1>
      <p class="hero-subtitle">
        تُحفظ قائمة المتابعة محليًا داخل متصفحك (<code>localStorage</code>). يمكنك تحديد <strong>السعر المستهدف بالجنيه المصري</strong> وإضافة ملاحظة شخصية لكل منتج، ومقارنته فورًا بالسعر المرجعي، والتحقق من السعر الآن على أمازون مصر، أو نسخ قائمة التسوق كاملة بضغطة زر.
      </p>
    </section>

    ${
      items.length === 0
        ? `
      <div class="state-box">
        <h2>قائمة المتابعة فارغة حاليًا</h2>
        <p>أضف أي منتج أو نسخة إلى قائمة المتابعة لتحديد السعر المستهدف ومقارنة الأسعار عند كل زيارة.</p>
        <div style="display:flex;justify-content:center;gap:0.65rem;flex-wrap:wrap">
          <a href="${appPath(`/`)}" class="btn-primary">تصفح الكتالوج العام</a>
          <a href="${appPath(`/tools/cash-vs-installment`)}" data-static-page="true" class="btn-outline">حاسبة الكاش مقابل التقسيط</a>
        </div>
      </div>
    `
        : `
      <div class="watchlist-toolbar">
        <div style="font-size:0.9rem;color:var(--text-secondary)">
          لديك <strong class="tabular-nums">${items.length}</strong> ${items.length === 1 ? 'منتج' : 'منتجات'} في قائمة المتابعة · <span id="watchlist-copy-status" role="status" style="color:var(--accent-primary);font-weight:700"></span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.5rem">
          <button type="button" id="copy-watchlist-shortlist-btn" class="btn-primary">نسخ قائمة التسوق</button>
          <a href="${appPath(`/tools/cash-vs-installment`)}" data-static-page="true" class="btn-outline">حاسبة الكاش والتقسيط</a>
        </div>
      </div>

      <div class="watchlist-cards-list">
        ${items
          .map((item, idx) => {
            const liveProduct = state.catalog.find(
              p => (p.variantKey || p.id || p.name) === item.variantKey
            );
            const currentLowest = liveProduct
              ? getLowestAvailableCashPrice(liveProduct)
              : null;
            const archivedLowest = liveProduct
              ? getLastKnownArchivedPrice(liveProduct)
              : item.lastKnownPrice;
            const targetVal = typeof item.targetPriceEgp === 'number' && item.targetPriceEgp > 0 ? item.targetPriceEgp : null;
            const noteVal = typeof item.note === 'string' ? item.note : '';

            let diffHtml =
              currentLowest === null
                ? '<span class="state-warn">غير متاح حاليًا (&lt; 48 ساعة)</span>'
                : '<span style="color:var(--text-muted)">لم يتغير عن سعر الحفظ</span>';
            if (typeof currentLowest === 'number' && typeof item.savedPrice === 'number') {
              if (currentLowest < item.savedPrice) {
                diffHtml = `<span class="state-ok">انخفض بمقدار ${currencyFmt.format(item.savedPrice - currentLowest)} ↓</span>`;
              } else if (currentLowest > item.savedPrice) {
                diffHtml = `<span class="state-warn">ارتفع بمقدار ${currencyFmt.format(currentLowest - item.savedPrice)} ↑</span>`;
              }
            }

            let targetStatusHtml = '<span style="color:var(--text-muted)">لم يُحدد سعر مستهدف بعد</span>';
            if (targetVal !== null && typeof currentLowest === 'number') {
              if (currentLowest <= targetVal) {
                targetStatusHtml = `<span class="state-ok">ضمن السعر المستهدف ✓ (أقل أو مساوٍ لـ ${currencyFmt.format(targetVal)})</span>`;
              } else {
                targetStatusHtml = `<span class="state-warn">أعلى من هدفك بـ ${currencyFmt.format(currentLowest - targetVal)}</span>`;
              }
            } else if (targetVal !== null) {
              targetStatusHtml = `<span style="color:var(--text-secondary)">الهدف ${currencyFmt.format(targetVal)} — بانتظار توفر عرض حديث</span>`;
            }

            const amzHref = getProductAmazonLiveHref(liveProduct || item.name);

            return `
              <article class="watchlist-item-card" data-watch-card="${escapeHtml(item.variantKey)}">
                <div class="watchlist-item-header">
                  <div>
                    <h2 style="margin:0;font-size:1.05rem;line-height:1.45">
                      <a href="${productPath(item.variantKey)}" style="color:var(--text-primary);text-decoration:none">
                        ${escapeHtml(item.name)}
                      </a>
                    </h2>
                    <div class="meta-line" style="margin-top:0.25rem">
                      <span>آخر فحص: ${item.lastCheckedAt ? dateFmt.format(new Date(item.lastCheckedAt)) : '—'}</span>
                      <span aria-hidden="true">·</span>
                      <span>${diffHtml}</span>
                    </div>
                  </div>
                  <button type="button" class="btn-outline remove-watch-btn" data-key="${escapeHtml(item.variantKey)}" style="min-height:44px;padding:0.3rem 0.8rem;font-size:0.84rem">حذف</button>
                </div>

                <div class="watchlist-prices-strip">
                  <div>
                    <div style="font-size:0.75rem;color:var(--text-muted)">السعر المتاح الآن (&lt; 48 ساعة)</div>
                    <div class="tabular-nums" style="font-weight:800;color:${typeof currentLowest === 'number' ? 'var(--accent-primary)' : 'var(--status-warn)'};font-size:1.02rem">
                      ${typeof currentLowest === 'number' ? currencyFmt.format(currentLowest) : 'غير متاح حاليًا'}
                    </div>
                    ${
                      currentLowest === null && typeof archivedLowest === 'number'
                        ? `<div class="tabular-nums" style="font-size:0.74rem;color:var(--text-muted);margin-top:0.15rem">آخر سعر مرصود سابقًا (غير متاح): ${currencyFmt.format(archivedLowest)}</div>`
                        : ''
                    }
                  </div>
                  <div>
                    <div style="font-size:0.75rem;color:var(--text-muted)">السعر عند الحفظ</div>
                    <div class="tabular-nums" style="font-weight:700">${typeof item.savedPrice === 'number' ? currencyFmt.format(item.savedPrice) : '—'}</div>
                  </div>
                  <div>
                    <div style="font-size:0.75rem;color:var(--text-muted)">حالة السعر المستهدف</div>
                    <div class="tabular-nums" style="font-size:0.84rem;font-weight:700">${targetStatusHtml}</div>
                  </div>
                </div>

                <form class="watchlist-target-form" data-target-form="${escapeHtml(item.variantKey)}">
                  <div class="filter-group">
                    <label for="wl-target-${idx}" class="filter-label">السعر المستهدف بالجنيه (اختياري)</label>
                    <input id="wl-target-${idx}" name="targetPriceEgp" type="number" inputmode="numeric" min="0" step="100" class="filter-select tabular-nums" value="${targetVal !== null ? escapeHtml(String(targetVal)) : ''}" placeholder="مثال: 18500">
                  </div>
                  <div class="filter-group">
                    <label for="wl-note-${idx}" class="filter-label">ملاحظة شخصية (الضمان، اللون، المتجر)</label>
                    <input id="wl-note-${idx}" name="note" type="text" maxlength="160" class="filter-select" value="${escapeHtml(noteVal)}" placeholder="مثال: ضمان محلي 256 جيجا — الشراء نقدًا">
                  </div>
                  <button type="submit" class="btn-secondary" style="min-height:44px">حفظ الهدف</button>
                </form>

                <div class="watchlist-item-actions">
                  <a href="${escapeHtml(amzHref)}" target="_blank" rel="noopener noreferrer sponsored" data-outbound-retailer="Amazon Egypt" data-offer-type="watchlist_amazon" data-product-category="${escapeHtml(item.category || 'phones')}" class="btn-amazon-live">
                    تحقق من السعر على أمازون ↗
                  </a>
                  <a href="${productPath(item.variantKey)}" class="btn-outline">عرض تفاصيل العروض</a>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>

      <p class="disclosure-callout">
        ${escapeHtml(disc.ar)} <span lang="en" dir="ltr">${escapeHtml(disc.en)}</span>
      </p>
    `
    }
  `;

  for (const form of container.querySelectorAll('.watchlist-target-form')) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const k = form.dataset.targetForm;
      const entry = state.watchlist[k];
      if (!entry) return;
      const rawTarget = form.querySelector('[name="targetPriceEgp"]')?.value?.trim() || '';
      const rawNote = form.querySelector('[name="note"]')?.value?.trim() || '';
      const parsedTarget = rawTarget === '' ? null : Math.max(0, Number(rawTarget));
      const cleanTarget = typeof parsedTarget === 'number' && Number.isFinite(parsedTarget) && parsedTarget > 0 ? Math.round(parsedTarget) : null;

      const next = {
        ...state.watchlist,
        [k]: {
          ...entry,
          targetPriceEgp: cleanTarget,
          note: rawNote.slice(0, 160),
          updatedAt: new Date().toISOString()
        }
      };
      saveWatchlist(next);
      trackPriceHubEvent('watchlist_target_set', {
        product_category: entry.category || 'phones',
        has_target_price: cleanTarget !== null,
        has_note: rawNote.length > 0
      });
      renderWatchlistView(container);
    });
  }

  const copyBtn = container.querySelector('#copy-watchlist-shortlist-btn');
  const copyStatus = container.querySelector('#watchlist-copy-status');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const lines = [`قائمة التسوق — PriceHub Egypt (${canonicalUrl('/watchlist')})`, ''];
      for (const item of Object.values(state.watchlist)) {
        const liveProduct = state.catalog.find(p => (p.variantKey || p.id || p.name) === item.variantKey);
        const refPrice = liveProduct
          ? (getLowestAvailableCashPrice(liveProduct) ?? getLastKnownArchivedPrice(liveProduct))
          : item.lastKnownPrice;
        const parts = [
          `• ${item.name}`,
          `  السعر المرجعي: ${typeof refPrice === 'number' ? currencyFmt.format(refPrice) : 'غير متاح'}`
        ];
        if (typeof item.targetPriceEgp === 'number' && item.targetPriceEgp > 0) {
          parts.push(`  السعر المستهدف: ${currencyFmt.format(item.targetPriceEgp)}`);
        }
        if (item.note) {
          parts.push(`  ملاحظة: ${item.note}`);
        }
        parts.push(`  الرابط: ${canonicalUrl(productPath(item.variantKey))}`);
        lines.push(parts.join('\n'));
      }
      const text = lines.join('\n');
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        if (copyStatus) copyStatus.textContent = '✓ تم نسخ قائمة التسوق إلى الحافظة';
      } catch {
        if (copyStatus) copyStatus.textContent = 'تعذّر النسخ التلقائي — يمكنك نسخ القائمة يدويًا.';
      }
    });
  }

  for (const btn of container.querySelectorAll('.remove-watch-btn')) {
    btn.addEventListener('click', () => {
      const k = btn.dataset.key;
      const next = { ...state.watchlist };
      delete next[k];
      saveWatchlist(next);
      renderWatchlistView(container);
    });
  }
}

function renderMarketReportView(container) {
  setDocumentMeta(
    'مؤشر أسعار السوق المصري — آخر رصد',
    'تقرير يومي لمتوسط وأدنى وأعلى أسعار الكاش بالجنيه المصري عبر الفئات وأكبر فروق التوفير بين المتاجر المصرية.'
  );

  const catalog = state.catalog || [];
  const liveOffers = catalog.flatMap(p => currentOffers(p.offers || []));
  const liveStores = new Set(liveOffers.map(o => o.merchantId || o.retailer).filter(Boolean)).size;
  const medianOf = arr => {
    if (!arr.length) return null;
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  };

  const catRows = CATEGORIES.map(cat => {
    const items = catalog.filter(p => p.category === cat.id);
    const livePrices = items.map(p => getLowestAvailableCashPrice(p)).filter(v => typeof v === 'number' && v > 0);
    const catLiveOffers = items.reduce((sum, p) => sum + currentOffers(p.offers || []).length, 0);
    return {
      cat,
      total: items.length,
      liveVariants: livePrices.length,
      liveOffers: catLiveOffers,
      min: livePrices.length ? Math.min(...livePrices) : null,
      median: medianOf(livePrices),
      max: livePrices.length ? Math.max(...livePrices) : null
    };
  });
  const totalVariants = catRows.reduce((s, r) => s + r.total, 0);
  const totalLiveVariants = catRows.reduce((s, r) => s + r.liveVariants, 0);
  const totalLiveOffers = catRows.reduce((s, r) => s + r.liveOffers, 0);

  const savingsGaps = catalog
    .map(p => {
      const ev = evaluateProductSavings(p);
      if (ev.status !== 'multi_store' || ev.estimatedSavingsEgp <= 0 || !ev.lowestOffer || !ev.highestOffer) return null;
      return {
        product: p,
        low: ev.lowestOffer,
        high: ev.highestOffer,
        diff: ev.estimatedSavingsEgp,
        pct: ev.estimatedSavingsPercent
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.diff - a.diff)
    .slice(0, 15);

  container.innerHTML = `
    <section class="hero-section">
      <div class="hero-kicker">بيانات سوق مصرية محدثة يوميًا · ${liveOffers.length} عرض متاح الآن (${totalLiveVariants} نسخة) من ${liveStores} متاجر</div>
      <h1 class="hero-title">مؤشر أسعار السوق المصري اليوم بالجنيه المصري</h1>
      <p class="hero-subtitle">ملخص الأسعار الآن لمتوسط وأدنى وأعلى أسعار الكاش عبر ${CATEGORIES.length} فئات رئيسية وأكبر فروق التوفير بين المتاجر المصرية المعتمدة.</p>
      <div class="ssr-quick-actions">
        <a href="${appPath(`/`)}" class="btn-primary">قارن الأسعار الآن</a>
        <a href="${appPath(`/tools/cash-vs-installment`)}" data-static-page="true" class="btn-secondary">حاسبة الكاش والتقسيط</a>
        <a href="${appPath(`/coverage`)}" class="btn-outline">تقرير تغطية المتاجر</a>
      </div>
    </section>

    <section class="form-card">
      <h2 style="margin-top:0">متوسط ونطاق الأسعار النقدية حسب الفئة</h2>
      <p style="font-size:0.84rem;color:var(--text-muted);margin:0 0 0.75rem">تُحسب القيم التالية من العروض المتاحة الآن (&lt; 48 ساعة) فقط: يوضح عمود «النسخ المتاحة الآن» عدد نسخ المنتجات المتاحة، بينما يوضح عمود «العروض المتاحة الآن» إجمالي العروض المباشرة المتاحة عبر المتاجر.</p>
      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>الفئة</th>
              <th>النسخ المرصودة</th>
              <th>النسخ المتاحة الآن</th>
              <th>العروض المتاحة الآن (&lt; 48 ساعة)</th>
              <th>أقل سعر كاش</th>
              <th>الوسيط (Median)</th>
              <th>أعلى سعر كاش</th>
            </tr>
          </thead>
          <tbody>
            ${catRows
              .map(
                r => `<tr>
              <td><a href="${appPath(`/category/${escapeHtml(r.cat.slug)}`)}"><strong>${escapeHtml(r.cat.nameAr)}</strong></a></td>
              <td class="tabular-nums">${r.total}</td>
              <td class="tabular-nums">${r.liveVariants}</td>
              <td class="tabular-nums state-ok"><strong>${r.liveOffers}</strong></td>
              <td class="tabular-nums">${r.min !== null ? currencyFmt.format(r.min) : '—'}</td>
              <td class="tabular-nums">${r.median !== null ? currencyFmt.format(r.median) : '—'}</td>
              <td class="tabular-nums">${r.max !== null ? currencyFmt.format(r.max) : '—'}</td>
            </tr>`
              )
              .join('')}
          </tbody>
          <tfoot>
            <tr>
              <td><strong>الإجمالي</strong></td>
              <td class="tabular-nums"><strong>${totalVariants}</strong></td>
              <td class="tabular-nums"><strong>${totalLiveVariants}</strong></td>
              <td class="tabular-nums state-ok"><strong>${totalLiveOffers}</strong></td>
              <td colspan="3" style="font-size:0.8rem;color:var(--text-muted)">مطابق لإحصائيات الكتالوج المباشر</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>

    ${
      savingsGaps.length
        ? `<section class="form-card">
      <h2 style="margin-top:0">أكبر فروق التوفير المؤكدة الآن لنفس النسخة بين المتاجر (${savingsGaps.length})</h2>
      <p style="font-size:0.84rem;color:var(--text-muted);margin:0 0 0.75rem">تُحسب الفروق حصريًا من العروض المتاحة الآن والمحدّثة خلال ٤٨ ساعة عبر متجرين مختلفين على الأقل (الأسعار النقدية قبل الشحن — يُستبعد أي عرض غير متوفر أو قديم).</p>
      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>المنتج والنسخة</th>
              <th>أقل سعر كاش متاح الآن</th>
              <th>أعلى سعر كاش متاح الآن</th>
              <th>فرق التوفير (قبل الشحن)</th>
            </tr>
          </thead>
          <tbody>
            ${savingsGaps
              .map(
                g => `<tr>
              <td><a href="${productPath(g.product.variantKey || g.product.id)}"><strong>${escapeHtml(g.product.name)}</strong></a></td>
              <td class="tabular-nums state-ok"><strong>${currencyFmt.format(g.low.cashPrice)}</strong> (${escapeHtml(g.low.retailer)})</td>
              <td class="tabular-nums">${currencyFmt.format(g.high.cashPrice)} (${escapeHtml(g.high.retailer)})</td>
              <td class="tabular-nums"><strong>وفّر ${currencyFmt.format(g.diff)} (${g.pct}%)</strong></td>
            </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>`
        : ''
    }
  `;
}

function renderCoverageView(container) {
  setDocumentMeta(
    'سجل التجار وتقرير التغطية في مصر',
    'تقرير شفاف بأعداد التجار المرشحين والمفعلين فعليًا حسب الفئة والمحافظة وحالة التحقق.'
  );

  const cov = state.coverage || computeCoverageReport(state.merchants);
  const s = cov.summary;
  const liveOffersNow = state.catalog.flatMap(p => currentOffers(p.offers || []));
  const liveStoresNowCount = new Set(liveOffersNow.map(o => o.merchantId || o.retailer).filter(Boolean)).size;

  container.innerHTML = `
    <section class="hero-section">
      <div class="hero-kicker">قياس شفاف بالأعداد الفعلية · نفرّق بوضوح بين المسجّلين، المفعّلين بمصدر أسعار، وذوي العروض المتاحة الآن</div>
      <h1 class="hero-title">سجل التجار وتقرير التغطية في مصر</h1>
      <p class="hero-subtitle">
        يحتوي السجل الأساسي على <strong class="tabular-nums">${s.independentMerchantsCount}</strong> تاجرًا وموزعًا مسجلًا في مصر، منها <strong class="tabular-nums">${s.activeMerchantsWithVerifiedSource}</strong> متجرًا مفعّلًا بمصدر أسعار موثق، و<strong class="tabular-nums state-ok">${liveStoresNowCount}</strong> متجرًا لديها عروض نقدية متاحة الآن خلال آخر ٤٨ ساعة.
        وجود التاجر في السجل لا يعني توفر عروض متاحة الآن له اليوم؛ نعرض فقط العروض التي نجحت مزامنتها وتوثيق سعرها خلال نافذة ٤٨ ساعة.
      </p>
    </section>

    <div class="stats-grid">
      <div class="stat-item">
        <div class="stat-label">متاجر مستقلة مسجلة</div>
        <div class="stat-value tabular-nums">${s.independentMerchantsCount}</div>
      </div>
      <div class="stat-item">
        <div class="stat-label">مفعّل بمصدر أسعار موثق</div>
        <div class="stat-value tabular-nums">${s.activeMerchantsWithVerifiedSource}</div>
      </div>
      <div class="stat-item">
        <div class="stat-label">متاجر بعروض متاحة الآن (&lt; 48 ساعة)</div>
        <div class="stat-value state-ok tabular-nums">${liveStoresNowCount}</div>
      </div>
      <div class="stat-item">
        <div class="stat-label">مرشح قيد المراجعة / متوقف</div>
        <div class="stat-value state-warn tabular-nums">${s.candidateMerchantsCount + s.pausedMerchantsCount}</div>
      </div>
    </div>

    <h2 style="font-size:1.2rem;margin-bottom:0.75rem">التغطية حسب الفئة وحالة التحقق</h2>
    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>الفئة</th>
            <th>إجمالي المتاجر المستقلة</th>
            <th>مفعّل بمصدر أسعار (Active)</th>
            <th>جاهز للاستيراد</th>
            <th>مرشح (Candidate)</th>
            <th>متوقف / تعطل المصدر</th>
          </tr>
        </thead>
        <tbody>
          ${cov.byCategory
            .filter(c => c.totalIndependent > 0)
            .map(
              c => `
            <tr>
              <td><strong>${escapeHtml(c.nameAr)}</strong></td>
              <td class="tabular-nums">${c.totalIndependent}</td>
              <td class="tabular-nums state-ok">${c.activeWithPriceSource}</td>
              <td class="tabular-nums">${c.readyForImport}</td>
              <td class="tabular-nums">${c.candidate}</td>
              <td class="tabular-nums">${c.pausedOrFailed}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>

    <h2 style="font-size:1.2rem;margin-bottom:0.75rem">التغطية حسب المحافظة / نطاق الخدمة</h2>
    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>المحافظة / النطاق</th>
            <th>المتاجر المسجلة</th>
            <th>المتاجر المفعّلة بمصدر أسعار</th>
          </tr>
        </thead>
        <tbody>
          ${cov.byGovernorate
            .map(
              g => `
            <tr>
              <td><strong>${escapeHtml(g.governorate)}</strong></td>
              <td class="tabular-nums">${g.totalIndependent}</td>
              <td class="tabular-nums state-ok">${g.activeWithPriceSource}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>

    <h2 style="font-size:1.2rem;margin-bottom:0.75rem">دليل التجار المسجلين (${state.merchants.length})</h2>
    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>المعرّف الثابت</th>
            <th>اسم التاجر</th>
            <th>الفئة</th>
            <th>نوع التاجر</th>
            <th>قناة البيع / الموقع</th>
            <th>الحالة</th>
            <th>مصدر الأسعار</th>
            <th>آخر مراجعة</th>
            <th>سبب الحالة / الملاحظة</th>
          </tr>
        </thead>
        <tbody>
          ${state.merchants
            .map(m => {
              const st = MERCHANT_STATUSES[m.status] || MERCHANT_STATUSES.candidate;
              const tp = MERCHANT_TYPES[m.merchantType] || MERCHANT_TYPES.retail_chain;
              const statusClass =
                m.status === 'active'
                  ? 'state-ok'
                  : m.status === 'paused' || m.status === 'no_source'
                    ? 'state-warn'
                    : 'state-warn';
              const catLabel =
                m.category === 'marketplace'
                  ? 'سوق متعدد البائعين'
                  : m.category === 'telecom'
                    ? 'شركة اتصالات'
                    : m.category === 'electronics'
                      ? 'إلكترونيات وموبايلات'
                      : m.category === 'appliances'
                        ? 'أجهزة وتلفزيونات'
                        : m.category === 'phones'
                          ? 'موبايلات وتابلت'
                          : m.category;
              return `
                <tr>
                  <td class="tabular-nums" style="font-size:0.82rem">${escapeHtml(m.id)}</td>
                  <td><strong>${escapeHtml(m.name)}</strong></td>
                  <td><span class="badge-subtle" style="font-size:0.78rem">${escapeHtml(catLabel)}</span></td>
                  <td>${escapeHtml(tp.labelAr)}</td>
                  <td>
                    ${
                      (() => {
                        const websiteHref = getSafeOutboundHref(m.website);
                        return websiteHref
                          ? `<a href="${escapeHtml(websiteHref)}" target="_blank" rel="${getOutboundRel(websiteHref)}" data-outbound-retailer="${escapeHtml(m.name)}" data-offer-type="merchant_directory" data-product-category="${escapeHtml(m.category || '')}" style="color:var(--accent-primary)">${escapeHtml(m.normalizedDomain || m.website)}</a>`
                          : '<span style="color:var(--text-muted)">فروع محلية / تواصل اجتماعي</span>';
                      })()
                    }
                  </td>
                  <td><span class="${statusClass}">${escapeHtml(st.labelAr)}</span></td>
                  <td>${m.priceSource ? escapeHtml(m.priceSource) : '<span style="color:var(--text-muted)">بلا مصدر مفعّل</span>'}</td>
                  <td class="tabular-nums" style="font-size:0.8rem">${m.lastReviewedAt ? dateFmt.format(new Date(m.lastReviewedAt)) : '—'}</td>
                  <td style="font-size:0.8rem;color:var(--text-secondary)">${m.failureReason ? escapeHtml(m.failureReason) : m.status === 'active' ? 'يعمل بنجاح' : '—'}</td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderAddStoreView(container) {
  setDocumentMeta(
    'أضف متجرك — التسجيل بالدعوة أو قوالب CSV',
    'انضم كتاجر معتمد عبر دعوة الإدارة أو حمّل قالب CSV الرسمي لتسجيل متجرك في PriceHub Egypt.'
  );

  const mailSubject = encodeURIComponent('طلب دعوة تسجيل متجر / مشرف سوق في PriceHub Egypt');
  const mailBody = encodeURIComponent(
    'مرحبًا إدارة PriceHub Egypt،\n\nأرغب في طلب دعوة انضمام:\n- اسم المتجر:\n- المحافظة / نطاق التغطية:\n- الفئة (موبايلات / إلكترونيات / أخرى):\n- رابط الموقع أو صفحة المتجر:\n- بريد Google المراد إصدار الدعوة له:\n'
  );

  container.innerHTML = `
    <section class="hero-section">
      <div class="hero-kicker">منصة مصرية · متاح لجميع المتاجر، الفروع المحلية، وتجار المحافظات وصفحات التواصل</div>
      <h1 class="hero-title">أضف متجرك في PriceHub Egypt</h1>
      <p class="hero-subtitle">
        يتم تفعيل حسابات التجار ومشرفي السوق في PriceHub Egypt <strong>بدعوة خاصة من إدارة المنصة</strong> لضمان موثوقية العروض المنشورة، كما يمكنك تنزيل قوالب CSV القياسية لتجهيز بيانات متجرك وعروضك.
      </p>
      <div class="price-status">التسجيل متاح بدعوة. جهّز اسم المتجر ورابطه وبيانات التواصل ثم أرسلها إلى ممثل المنصة.
        <button type="button" id="copy-request" class="btn-secondary">نسخ نموذج طلب دعوة</button>
      </div>
    </section>

    <div class="form-card">
      <h2 style="margin-top:0;font-size:1.2rem">1. هل لديك رمز دعوة بالفعل؟</h2>
      <p style="color:var(--text-secondary)">
        إذا استلمت رمز دعوة (<code>INV_...</code>) من <strong>إدارة المنصة</strong> على بريدك الإلكتروني، أدخله هنا للانتقال مباشرة إلى صفحة قبول الدعوة وتفعيل لوحة متجرك:
      </p>
      <div style="display:flex;gap:0.75rem;flex-wrap:wrap;max-width:520px;margin-bottom:1rem">
        <input id="enter-invite-code-input" type="text" class="filter-select" style="flex:1" placeholder="أدخل رمز الدعوة (مثال: INV_...)">
        <button type="button" id="go-to-invite-btn" class="btn-primary">فتح الدعوة</button>
      </div>
    </div>

    <div class="form-card">
      <h2 style="margin-top:0;font-size:1.2rem">2. تنزيل قوالب CSV القياسية للتجار والعروض</h2>
      <p style="color:var(--text-secondary)">
        لتجهيز بيانات متجرك أو قائمة أسعارك النقدية بالجنيه المصري، قم بتنزيل القوالب المعتمدة:
      </p>

      <div style="display:flex;gap:1rem;flex-wrap:wrap;margin:1.5rem 0">
        <a href="${appPath(`/templates/merchant-registration-template.csv`)}" download="merchant-registration-template.csv" class="btn-primary">
          ⬇ تنزيل قالب بيانات التاجر (CSV)
        </a>
        <a href="${appPath(`/templates/merchant-offers-template.csv`)}" download="merchant-offers-template.csv" class="btn-secondary">
          ⬇ تنزيل قالب عروض وأسعار المنتجات (CSV)
        </a>
      </div>
    </div>
  `;

  const request = container.querySelector('#copy-request');
  request.addEventListener('click',async () => {
    try { await navigator.clipboard.writeText(decodeURIComponent(mailBody)); request.textContent='تم نسخ الطلب'; }
    catch { request.parentNode.append(document.createTextNode(decodeURIComponent(mailBody))); }
  });

  const goBtn = container.querySelector('#go-to-invite-btn');
  const codeInp = container.querySelector('#enter-invite-code-input');
  if (goBtn && codeInp) {
    goBtn.addEventListener('click', () => {
      const code = codeInp.value.trim();
      if (code) {
        window.location.assign(appPath(`/invite/${encodeURIComponent(code)}`));
      }
    });
  }
}

function renderInfoView(container, pageType) {
  const affiliateDisclosure = getAffiliateDisclosure();
  if (pageType === 'methodology') {
    setDocumentMeta('طريقة المقارنة وتوحيد النسخ', 'تعرف على قواعد مطابقة المنتجات وفصل السعر النقدي عن التقسيط في PriceHub Egypt.');
    container.innerHTML = `
      <article class="form-card">
        <h1 style="margin-top:0">شرح طريقة المقارنة ومطابقة النسخ</h1>
        <p>يلتزم PriceHub Egypt بمعايير صارمة لضمان عدالة ودقة المقارنة بين المتاجر المصرية:</p>
        <ul>
          <li><strong>السعر النقدي المباشر فقط للمقارنة:</strong> نقارن السعر النقدي المباشر (الكاش) بالجنيه المصري الموثق برابط صفحة منتج مباشر، ولا نعرض روابط البحث العامة أو التقديرات كعروض مؤكدة.</li>
          <li><strong>فصل سعات التخزين والضمان والحالة:</strong> في الموبايلات، تُفصل نسخة <code>128GB</code> عن نسخة <code>256GB</code> تمامًا، كما يُفصل الجهاز الجديد عن المستعمل أو المجدد، والضمان المحلي عن الدولي.</li>
          <li><strong>التسجيل بالدعوات الموثقة:</strong> يتم تسجيل مشرفي السوق والتجار عبر دعوات خاصة مرتبطة بحساب Google الموثق وصلاحيات محكومة بقواعد أمان Firestore.</li>
        </ul>
        <h2 style="margin-top:1.25rem;font-size:1.15rem;color:var(--accent-primary)">إفصاح الشراكة وروابط الإحالة (Affiliate Disclosure)</h2>
        <p style="line-height:1.8">${escapeHtml(affiliateDisclosure.ar)}</p>
        <p lang="en" dir="ltr" style="color:var(--text-secondary);font-size:0.9rem">${escapeHtml(affiliateDisclosure.en)}</p>
      </article>
    `;
    return;
  }

  if (pageType === 'privacy') {
    setDocumentMeta('سياسة الخصوصية', 'سياسة الخصوصية وحفظ المفضلة محليًا في PriceHub Egypt.');
    container.innerHTML = `
      <article class="form-card">
        <h1 style="margin-top:0">سياسة الخصوصية</h1>
        <p>صُمم PriceHub Egypt ليعمل كمنصة مصرية لمقارنة الأسعار تحترم خصوصية المستخدم:</p>
        <ul>
          <li><strong>حفظ المفضلة والمقارنات محليًا للمتسوقين:</strong> تُخزن قائمة المنتجات المفضلة والمقارنات وتنبيهات انخفاض الأسعار محليًا داخل متصفحك (<code>localStorage</code>) بدون إجبار المتسوق على إنشاء حساب.</li>
          <li><strong>بوابة المشرفين والتجار:</strong> يستخدم المشرفون والتجار المدعوون تسجيل الدخول عبر Google مع عزل تام لبيانات الحسابات داخل قواعد أمان Firestore.</li>
          <li><strong>قياس الزيارات:</strong> راجع <a href="${appPath('/cookies')}">سياسة ملفات الارتباط</a> وخيارات الخصوصية في الهاب. لا ينبغي إرسال محتويات الحسابات أو رموز الدعوات أو القوائم الشخصية إلى التحليلات.</li>
        </ul>
      </article>
    `;
    return;
  }

  if (pageType === 'terms') {
    setDocumentMeta('شروط الاستخدام', 'شروط وأحكام استخدام منصة PriceHub Egypt لمقارنة الأسعار في مصر.');
    container.innerHTML = `
      <article class="form-card">
        <h1 style="margin-top:0">شروط الاستخدام</h1>
        <p>باستخدامك لمنصة PriceHub Egypt، فإنك توافق على الشروط والأحكام التالية:</p>
        <ul>
          <li><strong>الطبيعة الإرشادية للمقارنة:</strong> المنصة تقدم خدمة مقارنة الأسعار النقدية (الكاش) وتسهيل الوصول لمواقع المتاجر الرسمية في مصر. الأسعار وتوفر المنتجات قد تتغير لدى المتاجر لحظياً.</li>
          <li><strong>حقوق الملكية الفكرية:</strong> كافة التصاميم والعلامات التجارية المرتبطة بـ PriceHub Egypt محمية. أسماء المتاجر والعلامات التجارية المعروضة (مثل سامسونج، أمازون، ب.تيك) ملك لأصحابها الأصليين وتُستخدم لأغراض المقارنة.</li>
          <li><strong>الاستخدام العادل:</strong> يمنع استخدام الروبوتات أو السحب الآلي غير المصرح به لتعطيل خدمات المنصة أو خوادمها.</li>
        </ul>
      </article>
    `;
    return;
  }

  if (pageType === 'cookies') {
    setDocumentMeta('سياسة ملفات تعريف الارتباط', 'سياسة استخدام ملفات تعريف الارتباط (Cookies) في PriceHub Egypt.');
    container.innerHTML = `
      <article class="form-card">
        <h1 style="margin-top:0">سياسة ملفات تعريف الارتباط (Cookies)</h1>
        <p>نستخدم ملفات تعريف الارتباط والتقنيات المشابهة لتحسين تجربتك على المنصة:</p>
        <ul>
          <li><strong>التفضيلات المحلية:</strong> تخزين المنتجات المفضلة والمقارنات وتنبيهات انخفاض الأسعار محليًا في متصفحك.</li>
          <li><strong>التحليلات:</strong> قد يقيس Google Analytics أداء الصفحات العامة عبر الهاب وفق إعدادات الموافقة الموضّحة فيه. إذا استُخدم وضع الموافقة المتقدم، فقد تُرسل إشارات قياس محدودة دون ملفات تعريف ارتباط قبل الموافقة أو عند الرفض. راجع خيارات الخصوصية في الهاب لتغيير اختيارك.</li>
          <li><strong>الإعلانات:</strong> قد تُستخدم إعلانات Google AdSense؛ راجع إشعار الخصوصية وخيارات الموافقة المعروضة للإعلانات.</li>
        </ul>
      </article>
    `;
    return;
  }

  if (pageType === 'faq') {
    setDocumentMeta('الأسئلة الشائعة والدعم', 'الأسئلة الشائعة حول مقارنة الأسعار والمتاجر في PriceHub Egypt.');
    container.innerHTML = `
      <article class="form-card">
        <h1 style="margin-top:0">الأسئلة الشائعة والدعم</h1>
        <div style="display:flex;flex-direction:column;gap:1rem;margin-top:1rem">
          <div>
            <h2 style="margin:0 0 0.25rem 0;font-size:1.1rem;color:var(--accent-primary)">كيف يتم تحديد الأسعار النقدية (الكاش)؟</h2>
            <p style="margin:0;color:var(--text-secondary)">نقارن السعر النقدي الفعلي بالجنيه المصري الموثق برابط منتج مباشر، ونفصله تمامًا عن روابط البحث العامة أو عروض التقسيط.</p>
          </div>
          <div>
            <h2 style="margin:0 0 0.25rem 0;font-size:1.1rem;color:var(--accent-primary)">كيف يمكنني إضافة متجري إلى المنصة؟</h2>
            <p style="margin:0;color:var(--text-secondary)">يمكنك زيارة صفحة <a href="${appPath(`/add-store`)}">أضف متجرك</a> لتنزيل قوالب CSV القياسية أو طلب دعوة رسمية من الإدارة.</p>
          </div>
          <div>
            <h2 style="margin:0 0 0.25rem 0;font-size:1.1rem;color:var(--accent-primary)">هل المنصة مجانية تمامًا؟</h2>
            <p style="margin:0;color:var(--text-secondary)">نعم، استخدام منصة PriceHub Egypt لمقارنة الأسعار مجاني بالكامل للمتسوقين والزوار.</p>
          </div>
          <div>
            <h2 style="margin:0 0 0.25rem 0;font-size:1.1rem;color:var(--accent-primary)">ماذا يعني وسم «سعر مرجعي قديم»؟</h2>
            <p style="margin:0;color:var(--text-secondary)">تُطبّق المنصة معيار حداثة مدته 48 ساعة؛ وعند تجاوز 48 ساعة على آخر رصد للعرض يُعرض الوسم بوضوح لتذكيرك بمراجعة السعر الحالي في صفحة المتجر قبل الشراء.</p>
          </div>
          <div>
            <h2 style="margin:0 0 0.25rem 0;font-size:1.1rem;color:var(--accent-primary)">هل يحتوي الموقع على روابط شراكة (Affiliate) وهل تؤثر على ترتيب الأسعار؟</h2>
            <p style="margin:0;color:var(--text-secondary)">${escapeHtml(affiliateDisclosure.ar)} <span lang="en" dir="ltr">${escapeHtml(affiliateDisclosure.en)}</span></p>
          </div>
        </div>
      </article>
    `;
    return;
  }

  setDocumentMeta('عن الموقع', 'معلومات حول منصة PriceHub Egypt المصرية لمقارنة الأسعار في السوق المصري.');
  container.innerHTML = `
    <article class="form-card">
      <h1 style="margin-top:0">عن PriceHub Egypt</h1>
      <p>
        PriceHub Egypt منصة مصرية متخصصة في مقارنة أسعار الموبايلات، التابلت، اللابتوب، الإلكترونيات، والتلفزيونات والأجهزة المنزلية في مصر بالجنيه المصري عبر المتاجر المعتمدة.
      </p>
      <p style="margin-top:1rem">
        لطلب دعوة تسجيل متجر أو التواصل مع الإدارة: <a href="${STORE_SIGNUP}" class="tabular-nums" style="color:var(--accent-primary);font-weight:700">إدارة المنصة</a>
      </p>
    </article>
  `;
}

function findProductPageId(key) {
  if (!key) return null;
  if (typeof key === 'object') {
    if (key.pageId) return key.pageId;
    key = key.variantKey || key.id;
  }
  const fromCatalog = state.catalog.find(p => (p.variantKey || p.id) === key || p.pageId === key);
  if (fromCatalog?.pageId) return fromCatalog.pageId;
  const hs = state.homeSummary;
  if (hs) {
    const pools = [
      ...(hs.topShowcaseCards || []),
      ...(hs.latestHighlightCards || []),
      ...(hs.topLiveSavingsDeals || []).map(d => d?.product).filter(Boolean),
      ...(hs.categoryCards || []).flatMap(c => c?.preview || [])
    ];
    const fromSummary = pools.find(p => p && ((p.variantKey || p.id) === key || p.pageId === key));
    if (fromSummary?.pageId) return fromSummary.pageId;
  }
  return null;
}

function productPath(key) {
  const pageId = findProductPageId(key);
  const slug = pageId || (typeof key === 'object' ? (key?.variantKey || key?.id || '') : key);
  return appPath('/product/' + encodeURIComponent(slug));
}

function getActiveRoute() {
  const hash = window.location.hash;
  if (hash && hash !== '#/' && hash !== '#') {
    return hash.replace(/^#/, ''); // e.g. "/coverage", "/about"
  }
  const pathname = window.location.pathname;
  if (pathname && pathname !== '') {
    return stripAppBase(pathname); // e.g. "/coverage", "/product/...", "/"
  }
  return '/';
}

function renderCurrentRoute() {
  const route = getActiveRoute();
  const viewContainer = document.querySelector('#app-view');
  if (!viewContainer) return;

  for (const link of document.querySelectorAll('.nav-link, .mobile-drawer-link, .bottom-nav-item')) {
    const navKey = link.dataset.nav || link.dataset.bnav;
    if (!navKey) continue;
    const isActive =
      (navKey === 'home' && (route === '/' || route === '')) ||
      (navKey === 'advisor' && route.startsWith('/advisor')) ||
      (navKey === 'market-report' && route.startsWith('/market-report')) ||
      (navKey === 'compare' && route.startsWith('/compare')) ||
      (navKey === 'coverage' && route.startsWith('/coverage')) ||
      (navKey === 'watchlist' && (route.startsWith('/watchlist') || route.startsWith('/favorites'))) ||
      (navKey === 'methodology' && route.startsWith('/methodology')) ||
      (navKey === 'faq' && route.startsWith('/faq')) ||
      (navKey === 'admin' && (route.startsWith('/admin') || route.startsWith('/merchant') || route.startsWith('/invite')));
    link.classList.toggle('active', isActive);
  }

  const comparing = route === '/compare' || route.startsWith('/vs/');
  if (comparing && viewContainer.dataset.compareRoute !== route) {
    viewContainer.dataset.compareRoute = route;
    trackPriceHubEvent('compare_view', { link_type: route === '/compare' ? 'interactive' : 'editorial' });
  } else if (!comparing) {
    delete viewContainer.dataset.compareRoute;
  }
  renderCompareTray();
  if (route !== '/' && route !== '') {
    delete viewContainer.dataset.prerenderedHome;
    if (
      !state.fullCatalogLoaded &&
      !route.startsWith('/market-report') &&
      !route.startsWith('/vs/') &&
      !route.startsWith('/advisor')
    ) {
      viewContainer.innerHTML = `<div class="state-box"><p>جارٍ تحميل البيانات...</p></div>`;
      ensureFullCatalogLoaded().then(() => renderCurrentRoute());
      return;
    }
  }

  if (route.startsWith('/advisor')) {
    renderAdvisorView(viewContainer);
  } else if (route.startsWith('/market-report')) {
    if (viewContainer.dataset.ssrRoute === '/market-report') {
      return;
    }
    renderMarketReportView(viewContainer);
  } else if (route.startsWith('/product/')) {
    const variantKey = route.slice('/product/'.length).replace(/\/$/, '');
    renderProductDetailView(viewContainer, variantKey);
  } else if (route.startsWith('/vs/')) {
    if (viewContainer.dataset.ssrRoute?.startsWith('/vs/')) {
      return;
    }
    renderCompareView(viewContainer);
  } else if (route.startsWith('/category/')) {
    const rawSlug = decodeURIComponent(route.slice('/category/'.length).replace(/\/$/, ''));
    const catId = resolveCategoryId(rawSlug);
    const catMeta = catId ? getCategoryMeta(catId) : null;
    if (catMeta) {
      state.routeWasPhones = true;
      state.filters = {
        ...state.filters,
        query: '',
        keywords: null,
        category: catMeta.id,
        brand: 'all',
        storage: 'all',
        ram: 'all',
        retailer: 'all',
        minPrice: '',
        maxPrice: '',
        pricePreset: 'all'
      };
      state.budgetAssistantCategory = catMeta.id;
      state.activePresetId = null;
      state.browseMode = 'results';
      renderCatalogView(viewContainer, false, { type: 'category', slug: catMeta.slug, catMeta });
    } else {
      renderCatalogView(viewContainer, false);
    }
  } else if (route.startsWith('/brand/')) {
    const rawSlug = decodeURIComponent(route.slice('/brand/'.length).replace(/\/$/, '')).toLowerCase();
    const matchedProduct = state.catalog.find(p => p.brand && buildBrandSlug(p.brand) === rawSlug);
    const brandName = matchedProduct?.brand || rawSlug;
    state.routeWasPhones = true;
    state.filters = {
      ...state.filters,
      query: '',
      keywords: null,
      category: 'all',
      brand: brandName,
      storage: 'all',
      ram: 'all',
      retailer: 'all',
      minPrice: '',
      maxPrice: '',
      pricePreset: 'all'
    };
    state.activePresetId = null;
    state.browseMode = 'results';
    renderCatalogView(viewContainer, false, { type: 'brand', slug: rawSlug, brand: brandName });
  } else if (route.startsWith('/budget/')) {
    const rawSlug = decodeURIComponent(route.slice('/budget/'.length).replace(/\/$/, '')).toLowerCase();
    const preset = QUICK_BUDGET_PRESETS.find(p => (p.slug || p.id).toLowerCase() === rawSlug || p.id.toLowerCase() === rawSlug);
    if (preset) {
      state.routeWasPhones = true;
      state.activePresetId = preset.id;
      state.budgetAssistantCategory = preset.category || 'phones';
      state.filters = {
        ...state.filters,
        query: '',
        keywords: preset.keywords ? [...preset.keywords] : null,
        category: preset.category || 'all',
        brand: 'all',
        storage: 'all',
        ram: 'all',
        retailer: 'all',
        minPrice: preset.minPrice || '',
        maxPrice: preset.maxPrice || '',
        pricePreset: 'custom',
        sort: 'price_asc'
      };
      state.browseMode = 'results';
      renderCatalogView(viewContainer, false, { type: 'budget', slug: preset.slug || preset.id, preset });
    } else {
      renderCatalogView(viewContainer, false);
    }
  } else if (route.startsWith('/compare')) {
    renderCompareView(viewContainer);
  } else if (route === '/invite' || route.startsWith('/invite/')) {
    const token = route === '/invite' ? '' : route.slice('/invite/'.length);
    renderInviteClaimView(viewContainer, token);
  } else if (route.startsWith('/merchant')) {
    renderMerchantPortalView(viewContainer);
  } else if (route.startsWith('/admin')) {
    renderAdminDashboardView(viewContainer);
  } else if (route.startsWith('/phones')) {
    state.routeWasPhones = true;
    renderCatalogView(viewContainer, true);
  } else if (route.startsWith('/coverage')) {
    renderCoverageView(viewContainer);
  } else if (route.startsWith('/watchlist') || route.startsWith('/favorites')) {
    renderWatchlistView(viewContainer);
  } else if (route.startsWith('/add-store')) {
    renderAddStoreView(viewContainer);
  } else if (route.startsWith('/methodology')) {
    renderInfoView(viewContainer, 'methodology');
  } else if (route.startsWith('/about')) {
    renderInfoView(viewContainer, 'about');
  } else if (route.startsWith('/privacy')) {
    renderInfoView(viewContainer, 'privacy');
  } else if (route.startsWith('/terms')) {
    renderInfoView(viewContainer, 'terms');
  } else if (route.startsWith('/cookies')) {
    renderInfoView(viewContainer, 'cookies');
  } else if (route.startsWith('/faq')) {
    renderInfoView(viewContainer, 'faq');
  } else {
    const qParam = new URLSearchParams(window.location.search).get('q');
    if (qParam && qParam.trim() && !state.filters.query) {
      state.filters.query = qParam.trim();
      state.browseMode = 'results';
    } else if (state.routeWasPhones) {
      state.routeWasPhones = false;
      state.filters.category = 'all';
      state.filters.brand = 'all';
      state.filters.minPrice = '';
      state.filters.maxPrice = '';
      state.filters.keywords = null;
      state.activePresetId = null;
    }
    renderCatalogView(viewContainer, false);
  }
}

function focusHomeSearchInput() {
  if (getActiveRoute() !== '/') {
    history.pushState(null, '', appPath('/'));
    renderCurrentRoute();
  }
  const searchInput = document.querySelector('#search');
  if (searchInput) {
    searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => searchInput.focus(), 120);
  }
}

function scrollToHomeCategories() {
  resetCatalogBrowseState();
  if (getActiveRoute() !== '/') {
    history.pushState(null, '', appPath('/'));
  }
  renderCurrentRoute();
  const catStrip = document.querySelector('.category-strip');
  if (catStrip) {
    catStrip.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

document.querySelector('#header-quick-search-btn')?.addEventListener('click', focusHomeSearchInput);
document.querySelector('#mobile-nav-search-btn')?.addEventListener('click', focusHomeSearchInput);
document.querySelector('#mobile-nav-categories-btn')?.addEventListener('click', scrollToHomeCategories);

document.addEventListener('click', e => {
  const anchor = e.target.closest('a');
  if (!anchor) return;
  const href = anchor.getAttribute('href');
  if (!href) return;

  // Track outbound retailer clicks (non-PII)
  if (anchor.dataset.outboundRetailer || isAmazonEgyptUrl(href)) {
    try {
      const parsedHref = new URL(href);
      const host = parsedHref.hostname.replace(/^www\./i, '');
      const isAffiliate = isAmazonEgyptUrl(parsedHref.href);
      const cardId = anchor.closest('[data-product-id]')?.dataset.productId;
      const pageId = stripAppBase(location.pathname).match(/^\/product\/([a-f0-9]{16})(?:\/|$)/)?.[1];
      const eventParams = {
        product_type: anchor.dataset.productCategory || 'unknown',
        action_type: anchor.dataset.offerType || (href.includes('/s?k=') ? 'search_shortcut' : 'direct'),
        placement: pageId ? 'detail' : 'catalog',
        product_id: pageId || (/^[a-f0-9]{16}$/.test(cardId || '') ? cardId : undefined),
        retailer: anchor.dataset.outboundRetailer || host,
        offer_type:
          anchor.dataset.offerType ||
          (href.includes('/s?k=') || href.includes('/search') ? 'search_shortcut' : 'direct'),
        product_category: anchor.dataset.productCategory || 'unknown',
        is_affiliate: isAffiliate
      };
      if (isAffiliate) {
        eventParams.affiliate_network = 'amazon_eg';
      }
      trackPriceHubEvent('retailer_offer_click', eventParams);
    } catch {
      // Ignore invalid URL
    }
  }

  const cleanHrefPath = stripAppBase(href.split('?')[0].split('#')[0]);
  const privateTarget = href.startsWith('#/') ? href.slice(1).split('?')[0] : cleanHrefPath;
  if (isPrivilegedRoute(privateTarget) && (href.startsWith('#/') || (href.startsWith('/') && !href.startsWith('//')))) {
    e.preventDefault();
    window.location.assign(appPath(href.startsWith('#/') ? href.slice(1) : href));
    return;
  }
  const isStaticDedicatedPage =
    anchor.dataset.staticPage === 'true' ||
    /^\/(tools|guides|vs)\//.test(cleanHrefPath) ||
    cleanHrefPath === '/market-report' ||
    cleanHrefPath === '/methodology' ||
    cleanHrefPath === '/faq' ||
    cleanHrefPath === '/sitemap.xml' ||
    cleanHrefPath === '/llms.txt';

  const isInAppScope = !APP_BASE || href === APP_BASE || href.startsWith(APP_BASE + '/');

  if (
    href.startsWith('/') &&
    !href.startsWith('//') &&
    isInAppScope &&
    !isStaticDedicatedPage &&
    !anchor.hasAttribute('download') &&
    !anchor.getAttribute('target')
  ) {
    e.preventDefault();
    history.pushState(null, '', appPath(href));
    renderCurrentRoute();
    window.scrollTo(0, 0);
  } else if (href.startsWith('#/')) {
    e.preventDefault();
    const path = appPath(href.slice(1));
    history.pushState(null, '', path);
    renderCurrentRoute();
    window.scrollTo(0, 0);
  }
});

window.addEventListener('popstate', () => renderCurrentRoute());
window.addEventListener('hashchange', () => renderCurrentRoute());
loadInitialData();
