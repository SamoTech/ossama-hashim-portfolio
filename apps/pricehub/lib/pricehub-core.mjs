/**
 * PriceHub Egypt — Core Domain Schema, Normalization, Matching & Ingestion Engine
 * Supports:
 * - Unified Merchant Registry (92+ Egyptian merchants across 13 categories, governorate coverage, parent/branch/seller separation, deduplication)
 * - Multi-category Product & Variant matching (GTIN / Brand + Model + Variant attributes like storage, RAM, condition, warranty)
 * - Offer Contract (Cash price in EGP vs installment/conditional prices, shipping, coupon, availability vs verification failure vs price unavailable)
 * - Price History tracking (records new entry only when cash price changes; updates checkedAt on every valid read; marks stale offers on source failure)
 * - Connectors: Official API/Feed, Merchant CSV/JSON, and Authorized HTML/JSON-LD parser with robots/CAPTCHA/TLS/rate-limit safety.
 */

import {
  evaluateProductPerformance,
  parseGbValue,
  isLikelyLocalOfficialWarranty,
  classifyElectronicsSubType,
  scoreProductForUsage
} from './decision-engine.mjs?v=cb7edd1b26ca';

export const CATEGORIES = [
  {
    id: 'phones',
    slug: 'phones',
    aliases: ['phones', 'mobiles', 'smartphones'],
    nameAr: 'الموبايلات والهواتف الذكية',
    shortNameAr: 'الموبايلات',
    nameEn: 'Mobile Phones',
    shortDescAr: 'آيفون، سامسونج جالكسي، شاومي، أوبو، ريلمي، هونر، وفيفو مفصولة حسب السعة والرام والضمان المحلي.',
    guideHref: '/guides/phones-egypt',
    matchKeys: ['brand', 'model', 'storage', 'ram', 'condition', 'warranty']
  },
  {
    id: 'electronics',
    slug: 'laptops-pc',
    aliases: ['electronics', 'laptops-pc', 'laptops', 'computers'],
    nameAr: 'اللابتوب وقطع الكمبيوتر والشاشات',
    shortNameAr: 'اللابتوب والكمبيوتر',
    nameEn: 'Laptops, PC Components & Monitors',
    shortDescAr: 'لابتوب للدراسة والبرمجة والألعاب، شاشات كمبيوتر، وحدات NVMe SSD، رامات DDR5، وكروت شاشة في مصر.',
    guideHref: '/guides/laptops-egypt',
    matchKeys: ['brand', 'model', 'storage', 'specs', 'condition', 'warranty']
  },
  {
    id: 'tablets-wearables',
    slug: 'tablets-wearables',
    aliases: ['tablets-wearables', 'tablets', 'wearables', 'audio'],
    nameAr: 'التابلت والساعات الذكية والسماعات',
    shortNameAr: 'تابلت وساعات وسماعات',
    nameEn: 'Tablets, Smartwatches & Audio',
    shortDescAr: 'آيباد وجالكسي تاب، الساعات الذكية، سماعات AirPods وسماعات العزل ANC الأصلية بالأسعار النقدية.',
    guideHref: '/guides/tablets-wearables-egypt',
    matchKeys: ['brand', 'model', 'storage', 'specs', 'condition', 'warranty']
  },
  {
    id: 'appliances',
    slug: 'tvs-appliances',
    aliases: ['appliances', 'tvs-appliances', 'home-appliances'],
    nameAr: 'التكييفات والتلفزيونات والأجهزة المنزلية الكبيرة',
    shortNameAr: 'شاشات وتكييفات وأجهزة كبيرة',
    nameEn: 'ACs, Smart TVs & Large Appliances',
    shortDescAr: 'شاشات 4K سمارت، تكييفات إنفرتر، ثلاجات، غسالات، ديب فريزر، وميكروويف بضمان الوكيل في مصر.',
    guideHref: '/guides/appliances-tv-egypt',
    matchKeys: ['brand', 'model', 'capacity', 'color', 'warranty']
  },
  {
    id: 'gaming',
    slug: 'gaming',
    aliases: ['gaming', 'consoles', 'playstation', 'xbox'],
    nameAr: 'أجهزة الألعاب PlayStation و Xbox وملحقاتها',
    shortNameAr: 'أجهزة الألعاب',
    nameEn: 'Gaming Consoles & Accessories',
    shortDescAr: 'بلايستيشن 5، إكس بوكس سيريس، نينتندو سويتش، أذرع DualSense، وسماعات وملحقات الألعاب الأصلية.',
    guideHref: '/guides/gaming-egypt',
    matchKeys: ['brand', 'model', 'storage', 'condition', 'warranty']
  },
  {
    id: 'small-appliances',
    slug: 'small-appliances',
    aliases: ['small-appliances', 'kitchen', 'personal-care'],
    nameAr: 'أجهزة المطبخ الصغيرة والعناية الشخصية',
    shortNameAr: 'المطبخ والعناية الشخصية',
    nameEn: 'Small Kitchen & Personal Care',
    shortDescAr: 'قلايات هوائية، ماكينات قهوة، خلاطات ومفارم، مكانس ومكاوي، وماكينات حلاقة وعناية شخصية أصلية.',
    guideHref: '/guides/small-appliances-egypt',
    matchKeys: ['brand', 'model', 'capacity', 'warranty']
  },
  {
    id: 'fashion',
    slug: 'fashion',
    aliases: ['fashion', 'clothing', 'apparel', 'shoes', 'footwear', 'ملابس', 'أزياء', 'ازياء', 'احذية'],
    nameAr: 'الأزياء والملابس والأحذية',
    shortNameAr: 'الأزياء والملابس',
    nameEn: 'Fashion, Apparel & Footwear',
    shortDescAr: 'ملابس رجالي وحريمي، أحذية رياضية وكاجوال، جينز وشنط من أشهر الماركات والمتاجر الرسمية في مصر.',
    guideHref: '/guides/fashion-egypt',
    matchKeys: ['brand', 'model', 'color', 'condition']
  }
];

export const VALID_TECH_CATEGORIES = new Set(CATEGORIES.map(c => c.id));

export function resolveCategoryId(slugOrId) {
  const clean = String(slugOrId || '').trim().toLowerCase();
  if (!clean || clean === 'all') return 'all';
  const match = CATEGORIES.find(
    c => c.id === clean || c.slug === clean || (Array.isArray(c.aliases) && c.aliases.includes(clean))
  );
  return match ? match.id : null;
}

export function getCategoryMeta(slugOrId) {
  const id = resolveCategoryId(slugOrId);
  if (!id || id === 'all') return null;
  return CATEGORIES.find(c => c.id === id) || null;
}

export function slugifySeo(input, maxLen = 72) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, maxLen)
    .replace(/-$/g, '');
}

export function buildBrandSlug(brand) {
  return slugifySeo(brand, 48) || 'brand';
}

export const EGYPT_GOVERNORATES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'الشرقية', 'المنوفية', 'القليوبية',
  'البحيرة', 'الغربية', 'بور سعيد', 'دمياط', 'الإسماعيلية', 'السويس', 'كفر الشيخ',
  'الفيوم', 'بني سويف', 'المنيا', 'أسيوط', 'سوهاج', 'قنا', 'الأقصر', 'أسوان',
  'البحر الأحمر', 'الوادي الجديد', 'مطروح', 'شمال سيناء', 'جنوب سيناء', 'كل المحافظات'
];

export const MERCHANT_STATUSES = {
  candidate: { id: 'candidate', labelAr: 'مرشح', descriptionAr: 'تم اكتشاف التاجر ولم يُراجع مصدر أسعاره بعد' },
  verifying: { id: 'verifying', labelAr: 'قيد التحقق', descriptionAr: 'جاري مراجعة النشاط والنطاق الجغرافي وشروط الاستخدام' },
  ready_for_import: { id: 'ready_for_import', labelAr: 'جاهز للاستيراد', descriptionAr: 'تم اعتماد قناة البيانات (CSV/JSON/API) وجاهز للتشغيل' },
  active: { id: 'active', labelAr: 'مفعّل', descriptionAr: 'مصدر أسعار موثق ومفعّل يُنتج عروضًا منشورة' },
  paused: { id: 'paused', labelAr: 'متوقف', descriptionAr: 'توقف مؤقت بسبب حجب أو انتهاء مهلة أو صيانة المصدر' },
  no_source: { id: 'no_source', labelAr: 'بلا مصدر', descriptionAr: 'تاجر معروف لكن لا تتوفر له قناة أسعار إلكترونية أو ملف CSV حاليًا' }
};

export const MERCHANT_TYPES = {
  marketplace: { id: 'marketplace', labelAr: 'سوق متعدد البائعين' },
  retail_chain: { id: 'retail_chain', labelAr: 'سلسلة تجزئة' },
  specialized_store: { id: 'specialized_store', labelAr: 'متجر متخصص' },
  telecom_operator: { id: 'telecom_operator', labelAr: 'شركة اتصالات' },
  local_dealer: { id: 'local_dealer', labelAr: 'تاجر محلي / محافظة' },
  social_seller: { id: 'social_seller', labelAr: 'تاجر تواصل اجتماعي (بدون موقع)' },
  branch: { id: 'branch', labelAr: 'فرع تابع لسلسلة' },
  marketplace_seller: { id: 'marketplace_seller', labelAr: 'بائع داخل منصة سوق' },
  classifieds_platform: { id: 'classifieds_platform', labelAr: 'منصة إعلانات مبوبة' }
};

export const OFFER_AVAILABILITY = {
  in_stock: { id: 'in_stock', labelAr: 'متوفر' },
  out_of_stock: { id: 'out_of_stock', labelAr: 'غير متوفر (نفد المخزون)' },
  preorder: { id: 'preorder', labelAr: 'حجز مسبق' },
  pre_order: { id: 'pre_order', labelAr: 'حجز مسبق' },
  backorder: { id: 'backorder', labelAr: 'طلب مؤجل / انتظار التوريد' },
  unknown: { id: 'unknown', labelAr: 'حالة التوفر غير مؤكدة' },
  stale: { id: 'stale', labelAr: 'قراءة قديمة (> 48 ساعة)' },
  unavailable: { id: 'unavailable', labelAr: 'غير متاح حاليًا' },
  verification_failed: { id: 'verification_failed', labelAr: 'تعذّر التحقق' },
  price_unavailable: { id: 'price_unavailable', labelAr: 'السعر غير متاح' }
};

export const WARRANTY_LABELS_AR = {
  local_official: 'ضمان محلي رسمي',
  international: 'ضمان دولي / غير مؤكد الضريبة',
  store_warranty: 'سياسة استبدال/ضمان المتجر',
  seller: 'ضمان البائع',
  none: 'بدون ضمان',
  unverified: 'تحقق من الضمان لدى المتجر'
};

const AUTHORIZED_LOCAL_WARRANTY_MERCHANTS = new Set(['tradeline']);

/**
 * Determine honest warranty classification & verification status.
 * Never claims "ضمان محلي رسمي" unless explicitly stated by the merchant/listing or authorized brand reseller.
 */
export function resolveWarrantyInfo({ warranty = null, title = '', shippingNote = '', merchantId = '', category = '', warrantyVerified = null } = {}) {
  const combined = `${title || ''} ${shippingNote || ''}`;
  const rawW = String(warranty || '').toLowerCase().trim();

  if (
    rawW === 'international' ||
    rawW.includes('دولي') ||
    /بدون ضمان|ضمان دولي|\binternational\b|غير مدفوع الضريبة|غير شامل الضريبة|بدون ضريبة|not registered/i.test(combined)
  ) {
    return { warranty: 'international', warrantyVerified: true, labelAr: WARRANTY_LABELS_AR.international };
  }
  if (rawW === 'none' || rawW.includes('بدون')) {
    return { warranty: 'none', warrantyVerified: true, labelAr: WARRANTY_LABELS_AR.none };
  }
  if (category === 'fashion' || rawW === 'store_warranty' || rawW === 'store' || rawW.includes('متجر')) {
    return { warranty: 'store_warranty', warrantyVerified: true, labelAr: WARRANTY_LABELS_AR.store_warranty };
  }

  const explicitLocalEvidence =
    warrantyVerified === true ||
    AUTHORIZED_LOCAL_WARRANTY_MERCHANTS.has(String(merchantId || '').toLowerCase()) ||
    /ضمان محلي|ضمان الوكيل|ضمان رسمي|ضمان مصر|مدفوع الضريبة|شامل الضريبة|local\s+warranty|official\s+warranty|agent\s+warranty/i.test(
      String(title || '')
    );

  if (rawW === 'unverified') {
    return { warranty: 'unverified', warrantyVerified: false, labelAr: WARRANTY_LABELS_AR.unverified };
  }
  if (explicitLocalEvidence) {
    return { warranty: 'local_official', warrantyVerified: true, labelAr: WARRANTY_LABELS_AR.local_official };
  }
  return { warranty: 'unverified', warrantyVerified: false, labelAr: WARRANTY_LABELS_AR.unverified };
}

export function formatWarrantyLabelAr(offerOrProduct, fallbackProduct = null) {
  const w = offerOrProduct?.warranty || fallbackProduct?.warranty || 'unverified';
  const verified = offerOrProduct?.warrantyVerified;
  if (w === 'international') return WARRANTY_LABELS_AR.international;
  if (w === 'store_warranty') return WARRANTY_LABELS_AR.store_warranty;
  if (w === 'none') return WARRANTY_LABELS_AR.none;
  if (w === 'seller') return WARRANTY_LABELS_AR.seller;
  if (w === 'local_official' && verified === true) return WARRANTY_LABELS_AR.local_official;
  return WARRANTY_LABELS_AR.unverified;
}

/**
 * Normalize merchant or product text for deduplication and matching
 */
export function normalizeText(input) {
  if (!input) return '';
  return String(input)
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '') // strip Arabic diacritics
    .replace(/[^a-z0-9\u0621-\u064A]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalize URL domain to detect duplicate merchants
 */
export function normalizeDomain(urlStr) {
  if (!urlStr) return null;
  try {
    const url = new URL(urlStr.startsWith('http') ? urlStr : `https://${urlStr}`);
    return url.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Validate and sanitize real merchant product image URLs (HTTPS only, upgrades protocol-relative //cdn...).
 * Never accepts data:, javascript:, http:, or malformed URLs.
 */
export function sanitizeImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  let trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('//')) {
    trimmed = `https:${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Canonical storage tiers allowed in storage filters and spec extraction.
 */
export const CANONICAL_STORAGE_TIERS = new Set([
  '8GB', '16GB', '32GB', '64GB', '128GB', '256GB', '500GB', '512GB', '1TB', '2TB', '4TB'
]);

export const CANONICAL_RAM_TIERS = new Set([
  '1GB', '2GB', '3GB', '4GB', '6GB', '8GB', '12GB', '16GB', '24GB', '32GB', '48GB', '64GB'
]);

const BIDI_CONTROL_RE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripBidiControls(str) {
  return String(str || '').replace(BIDI_CONTROL_RE, '');
}

/**
 * Authoritative brand dictionary (smartphones, PCs/components, TVs & home appliances).
 * Matched with strict word boundaries so e.g. "Vivobook" NEVER matches "vivo".
 */
export const BRAND_DICTIONARY = [
  { key: 'asus', aliases: ['asus', 'vivobook', 'zenbook', 'rog strix', 'rog astral', 'tuf gaming', 'اسوس', 'أسوس'], label: 'Asus' },
  { key: 'microsoft', aliases: ['microsoft', 'surface', 'مايكروسوفت'], label: 'Microsoft' },
  { key: 'samsung', aliases: ['samsung', 'سامسونج', 'galaxy', 'جالكسي', 'جالاكسي', 'جلاكسي', 'odyssey g5', 'odyssey g7', 'odyssey g9'], label: 'Samsung' },
  { key: 'apple', aliases: ['apple', 'ابل', 'آبل', 'أبل', 'iphone', 'ايفون', 'آيفون', 'ipad', 'airpods', 'macbook'], label: 'Apple' },
  { key: 'xiaomi', aliases: ['xiaomi', 'شاومي', 'شاومى', 'mi', 'mijia', 'redmi', 'ريدمي', 'ريدمى', 'poco', 'بوكو'], label: 'Xiaomi' },
  { key: 'realme', aliases: ['realme', 'ريلمي', 'ريلمى'], label: 'realme' },
  { key: 'oppo', aliases: ['oppo', 'اوبو', 'أوبو'], label: 'OPPO' },
  { key: 'vivo', aliases: ['vivo', 'فيفو'], label: 'vivo' },
  { key: 'honor', aliases: ['honor', 'هونر'], label: 'HONOR' },
  { key: 'oneplus', aliases: ['oneplus', 'ون بلس'], label: 'OnePlus' },
  { key: 'infinix', aliases: ['infinix', 'انفينكس', 'إنفينكس', 'انفينيكس', 'انفنيكس', 'انفنكس'], label: 'Infinix' },
  { key: 'tecno', aliases: ['tecno', 'تكنو', 'تيكنو'], label: 'TECNO' },
  { key: 'hmd', aliases: ['hmd', 'إتش إم دي', 'اتش ام دي'], label: 'HMD' },
  { key: 'allcall', aliases: ['allcall', 'أول كول', 'اول كول'], label: 'AllCall' },
  { key: 'ila', aliases: ['ila'], label: 'ILA' },
  { key: 'nokia', aliases: ['nokia', 'نوكيا'], label: 'Nokia' },
  { key: 'motorola', aliases: ['motorola', 'موتورولا', 'moto'], label: 'Motorola' },
  { key: 'nothing', aliases: ['nothing', 'ناثينج'], label: 'Nothing' },
  { key: 'huawei', aliases: ['huawei', 'هواوي', 'هواوى'], label: 'HUAWEI' },
  { key: 'google', aliases: ['pixel', 'جوجل بيكسل'], label: 'Google' },
  { key: 'sony', aliases: ['sony', 'سوني', 'xperia'], label: 'Sony' },
  { key: 'hp', aliases: ['hp', 'victus', 'omnibook', 'pavilion', 'elitebook', 'probook'], label: 'HP' },
  { key: 'caseology', aliases: ['caseology', 'legion series from caseology'], label: 'Caseology' },
  { key: 'lenovo', aliases: ['lenovo', 'لينوفو', 'loq', 'ideapad', 'thinkpad', 'thinktab', 'legion'], label: 'Lenovo' },
  { key: 'dell', aliases: ['dell', 'ديل', 'inspiron', 'latitude', 'xps', 'alienware'], label: 'Dell' },
  { key: 'acer', aliases: ['acer', 'ايسر', 'أيسر', 'nitro', 'predator'], label: 'Acer' },
  { key: 'msi', aliases: ['msi'], label: 'MSI' },
  { key: 'gigabyte', aliases: ['gigabyte', 'aorus'], label: 'Gigabyte' },
  { key: 'sapphire', aliases: ['sapphire'], label: 'Sapphire' },
  { key: 'galax', aliases: ['galax'], label: 'GALAX' },
  { key: 'benq', aliases: ['benq'], label: 'BenQ' },
  { key: 'viewsonic', aliases: ['viewsonic', 'فيوسونيك'], label: 'ViewSonic' },
  { key: 'evga', aliases: ['evga'], label: 'EVGA' },
  { key: 'thermal grizzly', aliases: ['thermal grizzly'], label: 'Thermal Grizzly' },
  { key: 'compumarts', aliases: ['compumarts', 'first boot'], label: 'Compumarts' },
  { key: 'ctrl', aliases: ['ctrl'], label: 'CTRL' },
  { key: 'patriot', aliases: ['patriot', 'viper xtreme'], label: 'Patriot' },
  { key: 'teamgroup', aliases: ['teamgroup', 'team group', 't force'], label: 'TeamGroup' },
  { key: 'zotac', aliases: ['zotac'], label: 'ZOTAC' },
  { key: 'dobe', aliases: ['dobe'], label: 'Dobe' },
  { key: 'momax', aliases: ['momax'], label: 'Momax' },
  { key: 'gamma', aliases: ['gamma'], label: 'Gamma' },
  { key: 'pny', aliases: ['pny'], label: 'PNY' },
  { key: 'adata', aliases: ['adata', 'xpg'], label: 'ADATA' },
  { key: 'kioxia', aliases: ['kioxia'], label: 'KIOXIA' },
  { key: 'hikvision', aliases: ['hikvision'], label: 'Hikvision' },
  { key: 'hiksemi', aliases: ['hiksemi'], label: 'HIKSEMI' },
  { key: 'lexar', aliases: ['lexar'], label: 'Lexar' },
  { key: 'rapoo', aliases: ['rapoo'], label: 'Rapoo' },
  { key: 'meetion', aliases: ['meetion'], label: 'Meetion' },
  { key: 'timetec', aliases: ['timetec'], label: 'Timetec' },
  { key: 'sk hynix', aliases: ['sk hynix', 'hynix'], label: 'SK hynix' },
  { key: 'xigmatek', aliases: ['xigmatek'], label: 'XIGMATEK' },
  { key: 'darkflash', aliases: ['darkflash'], label: 'DarkFlash' },
  { key: 'cardoo', aliases: ['cardoo', 'كاردو', 'كاردوو'], label: 'Cardoo' },
  { key: 'tenda', aliases: ['tenda', 'تيندا'], label: 'Tenda' },
  { key: 'eti', aliases: ['eti'], label: 'ETI' },
  { key: 'digit', aliases: ['digit', 'ديجيت'], label: 'Digit' },
  { key: 'anker', aliases: ['anker', 'انكر', 'soundcore'], label: 'Anker' },
  { key: 'lg', aliases: ['lg', 'ال جي', 'إل جي'], label: 'LG' },
  { key: 'toshiba', aliases: ['toshiba', 'توشيبا'], label: 'Toshiba' },
  { key: 'panasonic', aliases: ['panasonic', 'باناسونيك'], label: 'Panasonic' },
  { key: 'babyliss', aliases: ['babyliss', 'بيبي ليس', 'بيبى ليس'], label: 'BaByliss' },
  { key: 'armadillo', aliases: ['armadillo', 'أرماديلو', 'ارماديلو'], label: 'Armadillo' },
  { key: 'vgr', aliases: ['vgr'], label: 'VGR' },
  { key: 'granzia', aliases: ['granzia', 'جرانزيا'], label: 'Granzia' },
  { key: 'smart gate', aliases: ['smart gate'], label: 'Smart Gate' },
  { key: 'bosch', aliases: ['bosch', 'بوش'], label: 'Bosch' },
  { key: 'zanussi', aliases: ['zanussi', 'زانوسي'], label: 'Zanussi' },
  { key: 'tornado', aliases: ['tornado', 'تورنيدو'], label: 'Tornado' },
  { key: 'sokany', aliases: ['sokany', 'سوكاني'], label: 'Sokany' },
  { key: 'haier', aliases: ['haier', 'هاير'], label: 'Haier' },
  { key: 'hyundai', aliases: ['hyundai', 'هيونداي'], label: 'Hyundai' },
  { key: 'kenwood', aliases: ['kenwood', 'كينوود'], label: 'Kenwood' },
  { key: 'ocean', aliases: ['ocean', 'أوشن', 'اوشن'], label: 'Ocean' },
  { key: 'touch', aliases: ['تاتش', 'touch healthy'], label: 'Touch' },
  { key: 'hisense', aliases: ['hisense', 'هايسنس'], label: 'Hisense' },
  { key: 'sharp', aliases: ['sharp', 'شارب'], label: 'Sharp' },
  { key: 'fresh', aliases: ['fresh', 'فريش'], label: 'Fresh' },
  { key: 'unionaire', aliases: ['unionaire', 'يونيون اير', 'يونيون إير'], label: 'Unionaire' },
  { key: 'beko', aliases: ['beko', 'بيكو'], label: 'Beko' },
  { key: 'ariston', aliases: ['ariston', 'أريستون', 'اريستون'], label: 'Ariston' },
  { key: 'kiriazi', aliases: ['kiriazi', 'كريازي'], label: 'Kiriazi' },
  { key: 'white point', aliases: ['white point', 'وايت بوينت'], label: 'White Point' },
  { key: 'playstation', aliases: ['playstation', 'بلايستيشن', 'ps5', 'ps4', 'dualsense'], label: 'PlayStation' },
  { key: 'xbox', aliases: ['xbox', 'اكس بوكس', 'إكس بوكس'], label: 'Xbox' },
  { key: 'nintendo', aliases: ['nintendo', 'نينتندو', 'nintendo switch'], label: 'Nintendo' },
  { key: 'logitech', aliases: ['logitech', 'لوجيتك', 'لوجيتيك'], label: 'Logitech' },
  { key: 'cougar', aliases: ['cougar', 'كوجار'], label: 'Cougar' },
  { key: 'pxn', aliases: ['pxn', 'بى اكس ان', 'بي اكس ان'], label: 'PXN' },
  { key: 'redragon', aliases: ['redragon', 'ريدراجون'], label: 'Redragon' },
  { key: 'fantech', aliases: ['fantech', 'فانتيك'], label: 'Fantech' },
  { key: 't-dagger', aliases: ['t dagger', 't-dagger'], label: 'T-Dagger' },
  { key: 'havit', aliases: ['havit'], label: 'Havit' },
  { key: 'razer', aliases: ['razer', 'ريزر'], label: 'Razer' },
  { key: 'hyperx', aliases: ['hyperx', 'هايبر اكس', 'هايبرإكس', 'هايبراكس'], label: 'HyperX' },
  { key: 'steelseries', aliases: ['steelseries'], label: 'SteelSeries' },
  { key: 'jbl', aliases: ['jbl', 'جي بي ال'], label: 'JBL' },
  { key: 'amazfit', aliases: ['amazfit', 'امازفيت'], label: 'Amazfit' },
  { key: 'garmin', aliases: ['garmin', 'جارمين'], label: 'Garmin' },
  { key: 'oraimo', aliases: ['oraimo', 'اورايمو'], label: 'Oraimo' },
  { key: 'braun', aliases: ['braun', 'براون'], label: 'Braun' },
  { key: 'philips', aliases: ['philips', 'فيليبس'], label: 'Philips' },
  { key: 'dyson', aliases: ['dyson', 'دايسون'], label: 'Dyson' },
  { key: 'tefal', aliases: ['tefal', 'تيفال'], label: 'Tefal' },
  { key: 'moulinex', aliases: ['moulinex', 'مولينكس'], label: 'Moulinex' },
  { key: 'delonghi', aliases: ['delonghi', 'ديلونجي'], label: 'DeLonghi' },
  { key: 'nespresso', aliases: ['nespresso', 'نسبريسو'], label: 'Nespresso' },
  { key: 'mienta', aliases: ['mienta', 'ميانتا'], label: 'Mienta' },
  { key: 'black decker', aliases: ['black decker', 'بلاك اند ديكر'], label: 'Black+Decker' },
  { key: 'tcl', aliases: ['tcl', 'تي سي ال'], label: 'TCL' },
  { key: 'carrier', aliases: ['carrier', 'كاريير', 'كارير'], label: 'Carrier' },
  { key: 'midea', aliases: ['midea', 'ميديا'], label: 'Midea' },
  { key: 'gree', aliases: ['gree', 'جري'], label: 'Gree' },
  { key: 'hoover', aliases: ['hoover', 'هوفر'], label: 'Hoover' },
  { key: 'corsair', aliases: ['corsair', 'كورسير'], label: 'Corsair' },
  { key: 'kingston', aliases: ['kingston', 'كينجستون'], label: 'Kingston' },
  { key: 'crucial', aliases: ['crucial'], label: 'Crucial' },
  { key: 'wd', aliases: ['western digital', 'wd black', 'wd blue'], label: 'Western Digital' },
  { key: 'tp-link', aliases: ['tp link', 'تي بي لينك'], label: 'TP-Link' },
  // Egyptian & Global Fashion, Apparel & Footwear Brands
  { key: 'town team', aliases: ['town team', 'townteam', 'تاون تيم'], label: 'Town Team' },
  { key: 'activ', aliases: ['activ', 'activ new', 'اكتيف', 'أكتيف'], label: 'Activ' },
  { key: 'dejavu', aliases: ['dejavu', 'deja vu', 'ديجافو'], label: 'DejaVu' },
  { key: 'dalydress', aliases: ['dalydress', 'daly dress', 'دالي دريس'], label: 'Dalydress' },
  { key: 'carina', aliases: ['carina', 'carina wear', 'كارينا'], label: 'Carina' },
  { key: 'dott jeans', aliases: ['dott jeans', 'dott', 'دوت جينز'], label: 'Dott Jeans' },
  { key: 'adidas', aliases: ['adidas', 'اديداس', 'أديداس'], label: 'Adidas' },
  { key: 'nike', aliases: ['nike', 'نايكي', 'نايك'], label: 'Nike' },
  { key: 'reebok', aliases: ['reebok', 'ريبوك'], label: 'Reebok' },
  { key: 'puma', aliases: ['puma', 'بوما'], label: 'Puma' },
  { key: 'caterpillar', aliases: ['caterpillar', 'cat footwear', 'كاتربيلر'], label: 'CAT' },
  { key: 'merrell', aliases: ['merrell', 'ميريل'], label: 'Merrell' },
  { key: 'airwalk', aliases: ['airwalk', 'ايرووك'], label: 'Airwalk' },
  { key: 'skechers', aliases: ['skechers', 'سكيتشرز'], label: 'Skechers' },
  { key: 'new balance', aliases: ['new balance', 'نيو بالانس'], label: 'New Balance' },
  { key: 'converse', aliases: ['converse', 'كونفرس'], label: 'Converse' },
  { key: 'vans', aliases: ['vans', 'فانز'], label: 'Vans' },
  { key: 'under armour', aliases: ['under armour', 'اندر ارمر'], label: 'Under Armour' },
  { key: 'timberland', aliases: ['timberland', 'تمبرلاند'], label: 'Timberland' },
  { key: 'lc waikiki', aliases: ['lc waikiki', 'ال سي وايكيكي'], label: 'LC Waikiki' },
  { key: 'defacto', aliases: ['defacto', 'ديفاكتو'], label: 'DeFacto' },
  { key: 'zara', aliases: ['zara', 'زارا'], label: 'Zara' },
  { key: 'concrete', aliases: ['concrete', 'كونكريت'], label: 'Concrete' },
  { key: 'mobaco', aliases: ['mobaco', 'موباكو'], label: 'Mobaco' }
];

function matchBrandAliasIndex(normalizedText, alias) {
  const normAlias = normalizeText(alias);
  if (!normAlias) return -1;
  const re = new RegExp(`(?:^|\\s)(${escapeRegExp(normAlias)})(?:\\s|$)`, 'i');
  const m = re.exec(normalizedText);
  return m ? m.index : -1;
}

/**
 * Detect all known brands mentioned in a text/slug using strict word boundaries,
 * ordered by earliest occurrence in the primary title (before free-gift bundle tails).
 */
export function detectBrandsInText(input) {
  const cleaned = stripBidiControls(input)
    // Ignore free-gift tails (e.g. "+ ايربودز x7 لايت" on HONOR phone bundles) when finding primary brands
    .replace(/(?:مع\s*هدي[ةه]|مه\s*هدي[ةه]|with\s*free\s*gift)[^|]*$/i, ' ');
  const norm = normalizeText(cleaned);
  if (!norm) return [];
  const matches = [];
  for (const b of BRAND_DICTIONARY) {
    let bestIdx = Number.POSITIVE_INFINITY;
    for (const a of b.aliases) {
      const idx = matchBrandAliasIndex(norm, a);
      if (idx >= 0 && idx < bestIdx) {
        bestIdx = idx;
      }
    }
    if (Number.isFinite(bestIdx)) {
      matches.push({ brand: b, idx: bestIdx });
    }
  }
  matches.sort((a, b) => a.idx - b.idx);
  return matches.map(m => m.brand);
}

/**
 * Classify product into one of VALID_TECH_CATEGORIES based on title keywords.
 */
export function classifyTechCategory(title, fallbackCategory = 'phones') {
  const raw = stripBidiControls(title).toLowerCase();
  const resolvedFallback = resolveCategoryId(fallbackCategory) || 'phones';

  // 0. Smartphone guard: phone bundles (e.g. "HONOR Magic8 Pro + Watch Fit", "OPPO Find X10 + AirPods") stay in phones
  const isExplicitTablet =
    /تابلت|آيباد|ايباد|إكس\s*باد|اكس\s*باد|\b(?:ipad|xpad|galaxy\s*tab|redmi\s*pad|honor\s*pad|xiaomi\s*pad|poco\s*pad|realme\s*pad|lenovo\s*tab|matepad|pad\s*\d|tablet)\b/i.test(
      raw
    );
  const isSmartphoneSignature =
    !isExplicitTablet &&
    /هاتف|موبايل|\b(?:iphone\s*\d|galaxy\s*(?:s2\d|a\d{2}|m\d{2}|z\s*(?:fold|flip))|redmi\s*(?:note|a\d|1[34567])|poco\s*[cxmf]|honor\s*(?:x\d|magic\s*(?:v?\d)|magic\d|\d{3})|oppo\s*(?:reno|find\s*x|a\d)|realme\s*(?:c\d|note|1[23456])|vivo\s*(?:v\d|y\d|x\d)|infinix\s*(?:hot|note|smart|gt)|tecno\s*(?:spark|camon)|motorola\s*edge|hmd\s*skyline|nova\s*\d)\b|ماجيك\s*(?:v?\d)/i.test(
      raw
    );
  if (isSmartphoneSignature && !/جراب|كفر|اسكرينة|\b(?:case|cover|protector|charger)\b/i.test(raw)) {
    return 'phones';
  }

  // 1. Gaming consoles, handhelds & gaming controllers/accessories
  if (
    /بلايستيشن|بلاي\s*ستيشن|إكس\s*بوكس|اكس\s*بوكس|نينتندو|ذراع\s*تحكم|يد\s*تحكم|\b(?:playstation|ps5|ps4|dualsense|dualshock|xbox\s*(?:series|one|wireless)|nintendo\s*switch|steam\s*deck|rog\s*ally|gaming\s*console|gaming\s*chair)\b/i.test(
      raw
    )
  ) {
    return 'gaming';
  }

  // 2. Large home appliances & Smart TVs (ACs, refrigerators, washers, TVs, microwaves)
  if (
    /ديب\s*فريزر|فريزر|ثلاجة|ثلاجه|غسالة|غساله|تكييف|ميكروويف|مبرد\s*مياه|منقي\s*هواء|فرن\s*غاز|بوتاجاز|تلفزيون|شاشة\s*سمارت|شاشه\s*سمارت|\b(?:refrigerator|freezer|washing\s*machine|washer|dishwasher|air\s*conditioner|microwave|water\s*dispenser|air\s*purifier|gas\s*oven|smart\s*tv|qled|uhd\s*tv|4k\s*tv|nano\s*4k)\b/i.test(
      raw
    )
  ) {
    return 'appliances';
  }

  // 3. Small kitchen appliances & personal care (air fryers, coffee, kettles, blenders, vacuums, grooming)
  if (
    /قلاية\s*هوائية|قلايه\s*هوائيه|مكنسة|مكنسه|مكواة|مكواه|غلاية|غلايه|خلاط|مفرمة|مفرمه|ساندوتش\s*ميكر|ماكينة\s*قهوة|ماكينه\s*قهوه|كبة|كبه|عجان|محضر\s*طعام|توستر|عصارة|عصاره|ماكينة\s*حلاقة|ماكينه\s*حلاقه|مجفف\s*شعر|مصفف\s*شعر|شواية\s*كهربائية|\b(?:air\s*fryer|vacuum\s*cleaner|steam\s*iron|kettle|hand\s*blender|blender|meat\s*grinder|sandwich\s*maker|coffee\s*maker|espresso|food\s*processor|toaster|juicer|trimmer|shaver|epilator|hair\s*dryer|hair\s*straightener)\b/i.test(
      raw
    )
  ) {
    return 'small-appliances';
  }

  // 4. Tablets, smartwatches, earbuds & personal audio
  if (
    /تابلت|آيباد|ايباد|إكس\s*باد|اكس\s*باد|ساعة\s*ذكية|ساعه\s*ذكيه|سماعة\s*رأس|سماعه\s*راس|سماعة|سماعه|سماعات|ايربودز|سبيكر|ساوند\s*بار|\b(?:ipad|xpad|galaxy\s*tab|redmi\s*pad|honor\s*pad|xiaomi\s*pad|poco\s*pad|realme\s*pad|lenovo\s*tab|matepad|tablet|smart\s*watch|smartwatch|watch\s*(?:ultra|series|fit|gt|x\d)|airpods|earbuds|galaxy\s*buds|headphone|headphones|headset|soundbar|bluetooth\s*speaker)\b/i.test(
      raw
    )
  ) {
    return 'tablets-wearables';
  }

  // 5. Laptops, monitors, PC components & networking
  if (
    /لابتوب|لاب\s*توب|حامل\s*تلفزيون|رسيفر|سويتش|راوتر|شاشة\s*كمبيوتر|شاشه\s*كمبيوتر|كارت\s*شاشة|طابعة|طابعه|\b(?:laptop|macbook|vivobook|zenbook|victus|omnibook|rog\s*strix|tuf\s*gaming|loq|legion|thinkpad|ideapad|inspiron|latitude|nitro|monitor|qd-oled|ssd|nvme|so-dimm|desktop\s*pc\s*memory|laptop\s*ram|pc\s*case|liquid\s*cooler|psu|power\s*supply|motherboard|router|switch|wall\s*mount|printer)\b/i.test(
      raw
    )
  ) {
    return 'electronics';
  }

  // 6. Fashion, Apparel, Footwear & Accessories
  if (
    resolvedFallback === 'fashion' ||
    /تيشيرت|تي\s*شيرت|قميص|بنطلون|بنطال|جينز|جاكيت|جاكت|سويت\s*شيرت|هودي|بلوفر|كارديجان|فستان|بلوزة|بلوزه|جيبة|جيبه|حذاء|أحذية|احذية|كوتشي|كوتشى|سنيكرز|بوت|صندل|شبشب|شنطة|شنطه|حقيبة|حقيبه|شراب|بدلة|بليزر|شورت|ترنج|بيجامة|بيجامه|عباية|عبايه|طرحة|سكارف|حزام|\b(?:t-shirt|tshirt|polo\s*shirt|shirt|trousers|pants|jeans|denim|jacket|coat|hoodie|sweatshirt|pullover|sweater|cardigan|blazer|dress|blouse|skirt|leggings|joggers|shorts|tracksuit|pajama|shoes|sneakers|running\s*shoes|boots|heels|loafers|moccasin|sandals|slippers|slides|handbag|crossbody|tote\s*bag|shoulder\s*bag|backpack|socks|scarf|belt|baggy\s*fit|slim\s*fit|oversized\s*tee)\b/i.test(
      raw
    )
  ) {
    return 'fashion';
  }

  return VALID_TECH_CATEGORIES.has(resolvedFallback) ? resolvedFallback : 'phones';
}

/**
 * Normalize storage capacity (e.g., "256 GB", "256 جيجا", "1 تيرابايت" -> "256GB", "1TB")
 * Rejects GPU model numbers (e.g. 3050GB) and non-canonical numbers.
 */
export function normalizeStorage(raw) {
  if (!raw) return null;
  const str = stripBidiControls(raw)
    .toUpperCase()
    .replace(/جيجا\s*بايت|جيجابايت|جيجا|غيغابايت|غيغا/g, 'GB')
    .replace(/تيرا\s*بايت|تيرابايت|تيرا/g, 'TB');
  const match = str.match(/(\d+)\s*(GB|TB)/i);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2].toUpperCase();
  const normalized = `${amount}${unit}`;
  return CANONICAL_STORAGE_TIERS.has(normalized) ? normalized : null;
}

/**
 * Normalize RAM capacity (e.g., "8GB RAM", "8 جيجا رام" -> "8GB")
 */
export function normalizeRam(raw) {
  if (!raw) return null;
  const str = stripBidiControls(raw)
    .toUpperCase()
    .replace(/جيجا\s*بايت|جيجابايت|جيجا|غيغابايت|غيغا/g, 'GB');
  const match = str.match(/(\d+)\s*GB/i);
  if (!match) return null;
  const normalized = `${Number(match[1])}GB`;
  return CANONICAL_RAM_TIERS.has(normalized) ? normalized : null;
}

/**
 * Strip GPU model/VRAM, screen sizes, and appliance units so they never pollute storage/RAM extraction.
 */
function sanitizeTitleForCapacityParsing(rawTitle) {
  const normalized = stripBidiControls(rawTitle)
    // Strip Shopify single-variant boilerplate before parsing
    .replace(/\bDefault\s+Title\b/gi, ' ')
    // Normalize Arabic storage/RAM units first (including 1 تيرا / 1 تيرابايت!)
    .replace(/جيجا\s*بايت|جيجابايت|جيجا|غيغابايت|غيغا/gi, ' GB ')
    .replace(/تيرا\s*بايت|تيرابايت|تيرا/gi, ' TB ');

  const hasExplicitRam = /(?:رام|رامات|ذاكرة\s*عشوائية|\bRAM\b|LPDDR\d|DDR\d)/i.test(normalized);
  const isStandaloneGpu =
    /(?:graphics\s*card|كارت\s*شاشة|\bgddr\d\b|\bradeon\s+rx\s*\d)/i.test(normalized) &&
    !/لابتوب|\b(?:laptop|vivobook|zenbook|victus|omnibook|rog\s*strix|tuf\s*gaming|katana|crosshair|loq|ideapad|thinkpad|ssd|nvme)\b/i.test(
      normalized
    );

  return normalized
    // Remove GPU model & VRAM tokens:
    // - On standalone GPUs or when explicit RAM exists, strip ALL VRAM (including 16GB/24GB/32GB and shorthand 6G/8G/16G)
    // - On laptops without explicit RAM label, strip 4|6|8|12 GB / 6G / 8G VRAM but preserve 16GB/32GB system RAM
    .replace(
      isStandaloneGpu || hasExplicitRam
        ? /(?:nvidia\s*®?\s*|amd\s*®?\s*)?(?:geforce\s*|radeon\s*)?(?:rtx|gtx|rx|arc)\s*™?\s*\d{3,4}(?:\s*(?:ti|super|xt|xtx|oc|gaming|ice|white|black|edition|gddr\d))*\s*(?:(?:بسعة|سعة)?\s*\d{1,2}\s*G(?:B)?|G(?:B)?)?(?:\s*gddr\d)?/gi
        : /(?:nvidia\s*®?\s*|amd\s*®?\s*)?(?:geforce\s*|radeon\s*)?(?:rtx|gtx|rx|arc)\s*™?\s*\d{3,4}(?:\s*(?:ti|super|xt))?(?:\s*(?:بسعة|سعة)?\s*(?:4|6|8|12)\s*G(?:B)?|\s*GB)?(?:\s*gddr\d)?/gi,
      ' '
    )
    // Remove standalone VRAM/graphics phrases and GDDR VRAM capacities (e.g. "16GB GDDR6")
    .replace(/\b\d{1,2}\s*GB\s*GDDR\d\w*\b/gi, ' ')
    .replace(/كارت\s*شاشة[^،,\-–—]+/gi, ' ')
    // Remove appliance & display units (liters, kg, watts, inches, Hz, rpm, mm, ml, mAh)
    .replace(/\d+(?:\.\d+)?\s*(?:كيلو|لتر|مل|وات|بوصة|بوصه|حصان|لفة|لفه|هرتز|ميجاهرتز|mah|rpm|hz|mhz|ghz|watt|w|l|ml|kg|mm|cm|inch)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extract brand, canonical model, storage, RAM, condition, warranty from title with strict context separation.
 * NEVER extracts RAM or storage from retailer URL slugs (which may be stale `-copy` handles).
 */
export function parsePhoneSpec(rawTitle, explicitProps = {}) {
  const title = stripBidiControls(rawTitle)
    .replace(/\bDefault\s+Title\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // 1. Word-boundary brand detection (prefer title-confirmed primary brand over potentially poisoned explicit brand)
  const titleBrands = detectBrandsInText(title);
  let detectedBrand = null;
  if (titleBrands.length > 0) {
    // Prefer the first brand appearing in the title; allow explicit brand only if it's ALSO confirmed in titleBrands
    // and isn't a secondary compatibility mention (e.g. "Logitech G29 for PS5" -> Logitech, "Dobe Stand for PS5" -> Dobe)
    if (explicitProps.brand) {
      const expNorm = normalizeText(explicitProps.brand);
      const expMatch = BRAND_DICTIONARY.find(
        b => b.key === expNorm || normalizeText(b.label) === expNorm || b.aliases.some(a => normalizeText(a) === expNorm)
      );
      if (expMatch && titleBrands[0].key === expMatch.key) {
        detectedBrand = expMatch.label;
      }
    }
    if (!detectedBrand) {
      detectedBrand = titleBrands[0].label;
    }
  } else if (
    (explicitProps.category === 'small-appliances' || explicitProps.category === 'appliances') &&
    /\btouch\b/i.test(title) &&
    !/pixelsense|silent\s+touch/i.test(title)
  ) {
    detectedBrand = 'Touch';
  } else if (explicitProps.brand) {
    const expNorm = normalizeText(explicitProps.brand);
    const expMatch = BRAND_DICTIONARY.find(
      b => b.key === expNorm || normalizeText(b.label) === expNorm || b.aliases.some(a => normalizeText(a) === expNorm)
    );
    detectedBrand = expMatch ? expMatch.label : String(explicitProps.brand).trim();
  }

  // 2. Context-aware Storage & RAM extraction
  const sanitized = sanitizeTitleForCapacityParsing(title);
  const isStandaloneGpu =
    /(?:graphics\s*card|كارت\s*شاشة|\bgddr\d\b|\bradeon\s+rx\s*\d{4})/i.test(title) &&
    !/لابتوب|\b(?:laptop|vivobook|zenbook|victus|omnibook|rog\s*strix|tuf\s*gaming|katana|crosshair|loq|ideapad|thinkpad|ssd|nvme)\b/i.test(
      title
    );
  const isRamModule =
    /(?:so-dimm|u-?dimm|desktop\s+(?:pc\s+)?(?:memory|ram)|laptop\s+ram|memory\s+kit|ddr[45][-\s]\d{4}|ddr[45]\s+\d+\s*mhz|valueram|fury\s+beast|vengeance\s+(?:rgb|lpx)|viper\s+xtreme|t-force\s+delta)/i.test(
      title
    ) && !/\b(?:ssd|nvme|laptop\b.*ssd|لابتوب|gaming\s*laptop|flex\s*pro)\b/i.test(title);
  const isStandaloneSsd =
    /\b(?:ssd|nvme)\b/i.test(title) &&
    !/لابتوب|\b(?:laptop|vivobook|zenbook|victus|omnibook|rog\s*strix|tuf\s*gaming|katana|crosshair|loq|ideapad|thinkpad|surface\s*pro|handheld|console|flex\s*pro)\b/i.test(
      title
    );
  const isLaptop =
    /لابتوب|لاب\s*توب|\b(?:laptop|vivobook|zenbook|victus|omnibook|rog\s*strix|tuf\s*gaming|katana|crosshair|loq|ideapad|thinkpad|surface\s*pro|macbook)\b/i.test(
      title
    );
  const detectedCategory = classifyTechCategory(title, explicitProps.category || 'phones');
  const isApplianceOrAccessory =
    isStandaloneGpu ||
    detectedCategory === 'appliances' ||
    detectedCategory === 'small-appliances' ||
    detectedCategory === 'fashion' ||
    /ساعة\s*ذكية|ساعه\s*ذكيه|سماعة\s*رأس|سماعه\s*راس|حامل\s*تلفزيون|رسيفر|سويتش|تلفزيون|شاشة\s*سمارت|\b(?:monitor|pc\s*case|liquid\s*cooler|psu|airpods|earbuds|smart\s*watch|smartwatch|headphone|switch|smart\s*tv|dualsense|stylus|cooling\s*stand|charging\s*station|gift\s*card)\b/i.test(
      title
    );

  let storage = null;
  let ram = null;
  let hasSpecConflict = false;
  let specConflictReason = null;

  if (isRamModule) {
    // Standalone RAM module: capacity is RAM, NEVER storage
    const m = sanitized.match(/\b(4|8|16|24|32|48|64)\s*GB\b/i);
    if (m) ram = normalizeRam(`${m[1]}GB`);
    storage = null;
  } else if (isApplianceOrAccessory) {
    storage = null;
    ram = null;
  } else {
    // Extract explicit RAM first (supports: "16GB RAM", "RAM 16G", "16GB LPDDR5X", "DDR5 16GB", "8GB DDR5", "رام 12 GB", "ذاكرة عشوائية 6 GB")
    const ramPatterns = [
      /(?:^|[\s،,\-–—(/|•])(\d{1,2})\s*G(?:B)?\s*(?:RAM|LPDDR\d\w*|DDR\d\w*|رامات|رام)(?=$|[\s،,\-–—)/+|•])/i,
      /(?:^|[\s،,\-–—(/|•])(?:RAM|DDR\d\w*|LPDDR\d\w*)\s*[:\-]?\s*(\d{1,2})\s*G(?:B)?(?=$|[\s،,\-–—)/+|•])/i,
      /(?:ذاكرة\s*عشوائية|رامات|رام|بذاكرة)\s*[:\-]?\s*(\d{1,2})\s*GB(?=$|[\s،,\-–—)/+|•])/i
    ];
    const matchedRams = new Set();
    for (const rp of ramPatterns) {
      const globalRp = new RegExp(rp.source, 'gi');
      for (const rm of sanitized.matchAll(globalRp)) {
        const normR = normalizeRam(`${rm[1]}GB`);
        if (normR) matchedRams.add(normR);
      }
    }
    if (matchedRams.size === 1) {
      ram = [...matchedRams][0];
    } else if (matchedRams.size > 1) {
      // Conflicting RAM values inside the same title (e.g. "8 جيجابايت رام ... (256GB / 12GB RAM)") -> flag ambiguity!
      hasSpecConflict = true;
      specConflictReason = `تعارض في سعة الرام داخل عنوان العرض (${[...matchedRams].join(' مقابل ')})`;
      ram = [...matchedRams][0];
    }

    // Extract explicit Storage (supports: "512GB SSD", "1TB NVMe SSD", "SSD سعة 512 GB", "سعة تخزين 128 GB", "1 TB")
    const storagePatterns = [
      /\b(\d{1,4})\s*(GB|TB)\s*(?:NVMe\s*)?(?:M\.2\s*)?(?:PCIe[^\s]*\s*)?(?:SSD|HDD|ROM)\b/i,
      /(?:SSD|NVMe|HDD|سعة\s*تخزين|تخزين|وتخزين)\s*(?:سعة\s*)?(\d{1,4})\s*(GB|TB)\b/i
    ];
    for (const sp of storagePatterns) {
      const sm = sanitized.match(sp);
      if (sm) {
        storage = normalizeStorage(`${sm[1]}${sm[2]}`);
        if (storage) break;
      }
    }

    // Check explicit "(256GB / 12GB RAM)" or "(8GB / 256GB)" pairs (ONLY when not a laptop/SSD)
    if (!isLaptop && !isStandaloneSsd) {
      // Pattern A: "(256GB / 12GB RAM)" -> left is storage, right is RAM
      const pairStorageFirst = sanitized.match(/\(\s*(\d{1,4})\s*(GB|TB)\s*\/\s*(\d{1,2})\s*GB\s*RAM\s*\)/i);
      if (pairStorageFirst) {
        const leftCap = normalizeStorage(`${pairStorageFirst[1]}${pairStorageFirst[2]}`);
        const rightRam = normalizeRam(`${pairStorageFirst[3]}GB`);
        if (ram && rightRam && ram !== rightRam) {
          hasSpecConflict = true;
          specConflictReason = `تعارض في سعة الرام بين العنوان (${ram}) وخيار النسخة (${rightRam})`;
        } else if (!ram && rightRam) {
          ram = rightRam;
        }
        // Guard against "(16GB / 16GB RAM)" where left == right RAM and < 32GB
        if (!storage && leftCap && (leftCap !== rightRam || pairStorageFirst[2].toUpperCase() === 'TB')) {
          const leftNum = parseInt(leftCap, 10);
          const ramNum = rightRam ? parseInt(rightRam, 10) : 0;
          if (pairStorageFirst[2].toUpperCase() === 'TB' || leftNum >= 32 || (leftNum >= 8 && ramNum <= 2)) {
            storage = leftCap;
          }
        }
      }

      // Pattern B: "8GB/256GB" or "12/512GB" (right NOT followed by RAM)
      if (!storage || !ram) {
        const slashMatch = sanitized.match(
          /(?:^|[\s(])(\d{1,2})\s*(?:GB)?\s*[/\\]\s*(\d{1,4})\s*(GB|TB)(?!\s*(?:RAM|رام|LPDDR|DDR))/i
        );
        if (slashMatch) {
          const leftRam = normalizeRam(`${slashMatch[1]}GB`);
          const rightSt = normalizeStorage(`${slashMatch[2]}${slashMatch[3]}`);
          if (!ram && leftRam) ram = leftRam;
          if (!storage && rightSt && (slashMatch[3].toUpperCase() === 'TB' || parseInt(rightSt, 10) >= 32)) {
            storage = rightSt;
          }
        }
      }
    }

    // Fallback scan of remaining capacities (removing already-matched RAM tokens first!)
    if (!storage) {
      const withoutRamTokens = sanitized
        .replace(/(?:^|[\s،,\-–—(/|•])(\d{1,2})\s*G(?:B)?\s*(?:RAM|LPDDR\d\w*|DDR\d\w*|رامات|رام)(?=$|[\s،,\-–—)/+|•])/gi, ' ')
        .replace(/(?:^|[\s،,\-–—(/|•])(?:RAM|DDR\d\w*|LPDDR\d\w*)\s*[:\-]?\s*(\d{1,2})\s*G(?:B)?(?=$|[\s،,\-–—)/+|•])/gi, ' ')
        .replace(/(?:ذاكرة\s*عشوائية|رامات|رام|بذاكرة)\s*[:\-]?\s*(\d{1,2})\s*GB(?=$|[\s،,\-–—)/+|•])/gi, ' ');
      const allCaps = [...withoutRamTokens.matchAll(/\b(\d{1,4})\s*(GB|TB)\b/gi)];
      // Prefer TB capacities first, then largest valid storage >= 32GB (or >= 8GB if RAM <= 2GB)
      const candidates = allCaps
        .map(m => ({
          val: Number(m[1]),
          unit: m[2].toUpperCase(),
          label: normalizeStorage(`${m[1]}${m[2]}`)
        }))
        .filter(c => c.label !== null);

      const tbCandidate = candidates.find(c => c.unit === 'TB');
      if (tbCandidate) {
        storage = tbCandidate.label;
      } else {
        const ramNum = ram ? parseInt(ram, 10) : 0;
        const gbCandidates = candidates.filter(c => {
          if (isLaptop) return c.val >= 128; // Laptops never have 12/16/32GB SSDs
          if (c.val >= 32) return true;
          return c.val >= 8 && ramNum > 0 && ramNum <= 2;
        });
        if (gbCandidates.length > 0) {
          if (isStandaloneSsd && candidates.length > 1) {
            storage = null;
          } else {
            gbCandidates.sort((a, b) => b.val - a.val);
            storage = gbCandidates[0].label;
          }
        }
      }
    }

    // Fallback for laptop/handheld RAM when only unlabeled "16GB 512GB SSD" appears
    if (!ram && (isLaptop || /\bhandheld\b/i.test(title))) {
      const m = sanitized.match(/\b(8|12|16|24|32|48|64)\s*GB\b/i);
      if (m) ram = normalizeRam(`${m[1]}GB`);
    }

    // Fall back to explicitProps only if valid and not colliding with parsed specs
    if (!storage && explicitProps.storage) {
      const expSt = normalizeStorage(explicitProps.storage);
      if (expSt && (!isLaptop || expSt.endsWith('TB') || parseInt(expSt, 10) >= 128)) {
        if (!ram || expSt !== ram || expSt.endsWith('TB')) {
          storage = expSt;
        }
      }
    }
    if (!ram && explicitProps.ram) {
      ram = normalizeRam(explicitProps.ram);
    } else if (ram && explicitProps.ram) {
      const expRam = normalizeRam(explicitProps.ram);
      if (expRam && expRam !== ram && detectedCategory === 'phones') {
        hasSpecConflict = true;
        specConflictReason = `تعارض في سعة الرام بين العنوان (${ram}) وخيار المتجر (${expRam})`;
      }
    }

    // Authoritative fixed Apple iPhone RAM (Apple never sells multiple RAM tiers for the same iPhone model)
    if (!ram && detectedBrand === 'Apple' && detectedCategory === 'phones') {
      const lowTitle = title.toLowerCase();
      if (/iphone\s*17\s*(?:pro|air)/i.test(lowTitle)) ram = '12GB';
      else if (/iphone\s*17\b/i.test(lowTitle)) ram = '8GB';
      else if (/iphone\s*16\b/i.test(lowTitle)) ram = '8GB';
      else if (/iphone\s*15\s*pro/i.test(lowTitle)) ram = '8GB';
      else if (/iphone\s*15\b/i.test(lowTitle)) ram = '6GB';
      else if (/iphone\s*14\b/i.test(lowTitle)) ram = '6GB';
      else if (/iphone\s*13\b/i.test(lowTitle)) ram = '4GB';
    }
  }

  // Condition: explicit title signals (Pre-Owned / Used / Refurbished) ALWAYS override a default 'new'
  const titleCondition = /مستعمل|\bused\b|pre[-\s]?owned/i.test(title)
    ? 'used'
    : /مجدد|معاد\s*تأهيله|\brefurbished\b|\brenewed\b/i.test(title)
      ? 'refurbished'
      : null;
  const condition = titleCondition || (explicitProps.condition ? normalizeCondition(explicitProps.condition) : 'new');

  const warrantyInfo = resolveWarrantyInfo({
    warranty: explicitProps.warranty,
    title,
    shippingNote: explicitProps.shippingNote,
    merchantId: explicitProps.merchantId,
    category: detectedCategory,
    warrantyVerified: explicitProps.warrantyVerified
  });

  // Extract clean model name
  let model = explicitProps.model ? stripBidiControls(explicitProps.model).replace(/\bDefault\s+Title\b/gi, ' ').replace(/\s+/g, ' ').trim() : '';
  if (!model) {
    if (detectedCategory === 'fashion') {
      model = title
        .replace(/\s*[-–—/|]\s*(?:XXS|XS|S|M|L|XL|XXL|2XL|3XL|4XL|5XL|\d{2})\s*$/i, '')
        .replace(/\s+/g, ' ')
        .trim();
    } else {
      model = canonicalizePhoneModel(title);
    }
  }

  return {
    brand: detectedBrand || 'Generic',
    model,
    storage: storage || null,
    ram: ram || null,
    condition,
    warranty: warrantyInfo.warranty,
    warrantyVerified: warrantyInfo.warrantyVerified,
    hasSpecConflict,
    specConflictReason
  };
}

export function normalizeCondition(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (s === 'used' || s.includes('مستعمل') || s.includes('pre-owned')) return 'used';
  if (s === 'refurbished' || s.includes('مجدد') || s.includes('renewed')) return 'refurbished';
  return 'new';
}

export function normalizeWarranty(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (!s || s === 'unverified' || s === 'unknown' || s.includes('تحقق')) return 'unverified';
  if (s === 'international' || s.includes('دولي')) return 'international';
  if (s === 'none' || s.includes('بدون')) return 'none';
  if (s === 'store_warranty' || s === 'store' || s.includes('متجر')) return 'store_warranty';
  if (s === 'seller' || s.includes('بائع')) return 'seller';
  return 'local_official';
}

/**
 * Canonicalize Arabic/English smartphone & tech model names safely:
 * - Uses strict Arabic word boundaries so "برامج", "رامات", "بسعة" are NEVER mangled.
 * - Preserves "Galaxy S26+" and "Pro Max".
 * - Strips BiDi control chars, "Default Title", color suffixes, gift bundles, and SIM/network boilerplate so cross-store offers merge cleanly.
 */
export function canonicalizePhoneModel(rawModel) {
  let s = stripBidiControls(rawModel).trim();
  if (!s) return '';

  // Strip Shopify meaningless default variant suffix
  s = s.replace(/\bDefault\s+Title\b/gi, ' ');
  // Remove parenthetical variant tags like "(256GB / 12GB RAM)" or "(512GB)"
  s = s.replace(/\(\s*\d{1,4}\s*(?:GB|TB)\s*(?:\/\s*\d{1,2}\s*GB\s*RAM)?\s*\)/gi, ' ');
  // Remove gift bundle descriptions in parentheses or after "مع هدية مجانية" / "مع هديه مجانيه" / "مه هديه مجانيه"
  s = s.replace(/(?:مع\s*|مه\s*)?(?:هدية\s*مجانية|هديه\s*مجانيه)[^()]*?(?:\([^)]*\))?/gi, ' ');
  s = s.replace(/\(\s*(?:بادز|ساعة|سماعات|اسكوتر|هديه|هدية|هونر\s*واتش)[^)]*\)/gi, ' ');
  // Remove trailing color/variant slash segments (e.g., "/ نبيتي", "/ Burgundy", "/ Star white", "/ أزرق سماوي", trailing "/")
  s = s.replace(/\s*\/\s*(?:[\u0621-\u064A\s]+|black|white|blue|green|gold|silver|grey|gray|purple|orange|pink|red|yellow|burgundy|titanium|mint|deep\s+\w+|star\s+\w+|night\s+\w+|light\s+\w+|cypress\s+\w+|cosmic\s+\w+|desert\s+\w+)?\s*$/gi, ' ');
  s = s.replace(/\s*\/\s*\/\s*/g, ' ');

  s = s
    .replace(/(?:^|\s)(?:آبل|أبل|ابل)(?=\s|$)/gi, ' Apple')
    .replace(/(?:^|\s)سامسونج(?=\s|$)/gi, ' Samsung')
    .replace(/(?:^|\s)(?:جالاكسي|جالكسي|جلاكسي)(?=\s|$)/gi, ' Galaxy')
    .replace(/(?:^|\s)(?:آيفون|ايفون)(?=\s|$)/gi, ' iPhone')
    .replace(/برو\s+ماكس/gi, 'Pro Max')
    .replace(/(?:^|\s)ماكس(?=\s|$)/gi, ' Max')
    .replace(/(?:^|\s)(?:ألترا|الترا)(?=\s|$)/gi, ' Ultra')
    .replace(/(?:^|\s)بلس(?=\s|$)/gi, ' Plus')
    .replace(/(?:^|\s)برو(?=\s|$)/gi, ' Pro')
    .replace(/(?:^|\s)لايت(?=\s|$)/gi, ' Lite')
    .replace(/(?:^|\s)(?:شاومي|شاومى)(?=\s|$)/gi, ' Xiaomi')
    .replace(/(?:^|\s)(?:ريدمي|ريدمى)(?=\s|$)/gi, ' Redmi')
    .replace(/(?:^|\s)بوكو(?=\s|$)/gi, ' POCO')
    .replace(/(?:^|\s)نوت(?=\s|$)/gi, ' Note')
    .replace(/(?:^|\s)هونر(?=\s|$)/gi, ' HONOR')
    .replace(/(?:^|\s)ماجيك(?=\s|$)/gi, ' Magic')
    .replace(/(?:^|\s)لينوفو(?=\s|$)/gi, ' Lenovo')
    .replace(/(?:^|\s)براون(?=\s|$)/gi, ' Braun')
    .replace(/(?:^|\s)(?:ريلمي|ريلمى)(?=\s|$)/gi, ' realme')
    .replace(/(?:^|\s)(?:أوبو|اوبو)(?=\s|$)/gi, ' OPPO')
    .replace(/(?:^|\s)(?:إنفينكس|انفينكس|انفينيكس|انفنيكس)(?=\s|$)/gi, ' Infinix')
    .replace(/(?:^|\s)(?:تيكنو|تكنو)(?=\s|$)/gi, ' TECNO')
    .replace(/(?:^|\s)فيفو(?=\s|$)/gi, ' vivo')
    .replace(/(?:^|\s)نوكيا(?=\s|$)/gi, ' Nokia')
    .replace(/(?:^|\s)(?:إيربودز|ايربودز)(?=\s|$)/gi, ' AirPods')
    .replace(/(?:^|\s)سمارت(?=\s+\d|\s+hd|\s+pro|\s+plus|$)/gi, ' Smart')
    // Strip verbose spec-sheet tails appended to titles by some stores (e.g. Smart Koshk `6.3" Super Retina XDR OLED...`)
    .replace(/\s+\d(?:\.\d{1,2})?\s*["″”]\s*(?:super\s+retina|dynamic\s+ltpo|amoled|oled|lcd|foldable|ips|hd\+|fhd\+|ltpo|display|screen|super\s+amoled).*$/gi, ' ')
    .replace(/(?:^|\s)(?:موبايل|هاتف|جوال)(?=\s|$)/gi, ' ')
    .replace(/(?:شبكة\s+)?الجيل\s+الخامس/gi, ' 5G ')
    .replace(/بشريحة\s+اتصال\s+واحدة\s*(?:\+|&|و)\s*شريحة\s+الكترونية(?:\s*eSIM)?/gi, ' ')
    .replace(/بشريحتين\s+اتصال|بشريحة\s+اتصال\s+واحدة|شريحة\s+واحدة|شريحتين|بشريحتين|بشرحتين|ثنائي\s+الشريحة|ثنائى\s+الشريحة|مزدوج\s+الشريحة|شريحة\s+الكترونية|شبكة\s+الجيل\s+الرابع|الجيل\s+الرابع|يدعم/gi, ' ')
    .replace(/\b(?:dual\s*sim|single\s*sim|esim|lte|middle east version|with free gift.*|warranty.*)\b/gi, ' ')
    // Strip explicit storage/RAM pairs ONLY when separated by / or \ (NEVER strip '+' in S26+!)
    .replace(/(?:^|\s)\d{1,2}\s*(?:GB|جيجا\s*بايت|جيجابايت|جيجا)?\s*[/\\]\s*\d{2,4}\s*(?:GB|TB|جيجا\s*بايت|جيجابايت|جيجا|تيرا\s*بايت|تيرابايت|تيرا)(?=\s|$)/gi, ' ')
    .replace(/\b\d{1,4}\s*(?:GB|TB)\s*(?:RAM|SSD|NVMe)?\b/gi, ' ')
    .replace(/(?:^|[\s،,\-–—])(?:\d{1,4})\s*(?:جيجا\s*بايت|جيجابايت|جيجا|غيغابايت|تيرا\s*بايت|تيرابايت|تيرا)(?:\s*(?:رام|رامات))?(?=$|[\s،,\-–—])/gi, ' ')
    // Arabic word-boundary safe stripping (NEVER touches برامج, بسعة, رامات inside other words!)
    .replace(/(?:^|[\s،,\-–—])(?:رامات|رام|سعة|ذاكرة الوصول العشوائي|بذاكرة|وتخزين|تخزين|باللون|لون|شبكة|اتصال|مجدد|جديد|مستعمل)(?=$|[\s،,\-–—:])/gi, ' ')
    // Strip freebie gift accessories appended by some retailers (e.g. "ريلمي سيلفي ستيك", "هولدر عربيه ريلمي")
    .replace(/(?:مع\s*)?(?:ريلمي\s+سيلفي\s+ستيك|سيلفي\s+ستيك|هولدر\s+عربي[ةه](?:\s+ريلمي)?|جراب\s+هدي[ةه]|باور\s+بانك\s+هدي[ةه])/gi, ' ')
    // Strip common trailing color names (Arabic & English) after dash or at end of phone titles
    .replace(/\s*[-–—]\s*(?:تيتانيوم\s+\S+|برتقالي\s+كوزميك|أخضر\s+رمادي\s+أوسوم|أزرق\s+آيسي\s+أوسوم|الأزرق\s+الداكن|أسود(?:\s+\S+)?|اسود(?:\s+\S+)?|أبيض(?:\s+\S+)?|ابيض(?:\s+\S+)?|أزرق(?:\s+\S+)?|ازرق(?:\s+\S+)?|أخضر(?:\s+\S+)?|اخضر(?:\s+\S+)?|ذهبي(?:\s+\S+)?|فضي(?:\s+\S+)?|رمادي(?:\s+\S+)?|كحلي(?:\s+\S+)?|فحمي(?:\s+\S+)?|ليلاك(?:\s+\S+)?|بنفسجي(?:\s+\S+)?|برتقالي(?:\s+\S+)?|ارجواني|أرجواني|احمر|أحمر|نبيتي|سماوي|وردي|بينك|تيل|سايج|ساج|سيلفر|ألترامارين|الترامارين|لافندر|ميست|ستارلايت|ميدنايت|كوزميك|black|white|blue|green|gold|silver|grey|gray|purple|orange|pink|red|yellow|teal|sage|ultramarine|lavender|starlight|midnight|graphite|obsidian|desert|natural|cosmic\s+orange|deep\s+blue|mist\s+blue|sky\s+blue|light\s+gold|titanium\s+\w+|\w+\s+titanium)\s*$/gi, ' ')
    .replace(/(?:^|\s)(?:فضي\s+تيتانيوم(?:\s+وايت)?|رمادي\s+تيتانيوم|أبيض\s+تيتانيوم|ابيض\s+تيتانيوم|تيتانيوم\s+ديزرت|تيتانيوم\s+أسود|تيتانيوم\s+رمادي|تيتانيوم|أسود\s+سوان|أسود\s+فيلفيت|أسود\s+داكن|اسود\s+ميدنايت|أزرق\s+كينج\s+فيشر|أزرق\s+ياقوتي|أزرق\s+آيس|أزرق\s+آيسي|أزرق\s+سماوي|سماوي\s+اوشن|سماوي\s+أوشن|الأزرق\s+الداكن|ازرق\s+جلوينج|ابيض\s+ميست|أحمر\s+باشن|احمر\s+باشن|بيج\s+ساند|بنفسجي\s+باروت|بنفسجي\s+بلوم|أخضر\s+بيكوك|أخضر\s+فورست|فضي\s+ميتيور|ذهبي\s+ديزرت|ذهبي\s+صن\s+رايز|ذهبي\s+أورورا|برتقالي\s+كوزميك|كوزميك\s+أورانج|كوزميك|بلاتينيوم|ليمون|ليموني|اصفر|أصفر|أوسوم|اوسوم|أوسم|اوسم|آيسي|ايسي|ليلاك|فحمي|كحلي|زيتوني|بيتش|فايولت|ارجواني|أرجواني|برتقالي|احمر|أحمر|وردي|بينك|تيل|سايج|ساج|سيلفر|ألترامارين|الترامارين|لافندر|ديب\s+بلو|ميست\s+بلو|تيل\s+أخضر|أسود|اسود|أبيض|ابيض|أزرق|ازرق|أخضر|اخضر|ذهبي|فضي|رمادي|بنفسجي|سماوي|بيج)(?=\s|$)/gi, ' ')
    .replace(/(?:^|\s)(?:cosmic\s+orange|deep\s+blue|mist\s+blue|sky\s+blue|light\s+gold|desert\s+titanium|natural\s+titanium|black\s+titanium|white\s+titanium|awesome\s+(?:iceblue|lilac|navy|lemon|graphite|violet|pink|olive|lightgray|white|black)|sage|teal|ultramarine|lavender|starlight|midnight|graphite|obsidian|platinum|titanium|pink|purple|yellow|orange|silver|gold|green|blue|white|black|grey|gray|violet|cyan|beige|navy|cream|coral|mint|bronze)(?=\s|$)/gi, ' ')
    .replace(/\b5G(?:\s+5G)+\b/gi, '5G')
    // Strip redundant 4G suffix (keep 5G distinct on mid-range phones so 4G & 5G never mix!)
    .replace(/\b4G\b/gi, ' ')
    .replace(/\b5G\b/gi, (m, offset, full) => (/\b(?:S25|S26|iPhone\s+1[345678])\b/i.test(full) ? ' ' : m))
    .replace(/(?:^|\s)[-|–—،,&\/]+(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Deduplicate immediate repeated words (e.g. "HONOR HONOR 600" -> "HONOR 600", "White White" -> "White")
  s = s.replace(/\b([a-zA-Z]+)\s+\1\b/gi, '$1');
  return s;
}

export function canonicalizeNonPhoneModel(brand, rawModel, category) {
  const text = String(rawModel || '')
    .replace(/\bDefault\s+Title\b/gi, ' ')
    .replace(/\b([a-zA-Z]+)\s+\1\b/gi, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  const b = String(brand || '').toLowerCase();
  if (!text || category === 'fashion') return text;

  // Apple Tablets, Audio & Accessories (strict exact-model matching — never mixes Pro/Air/Mini/ANC/Cellular;
  // decides AirPods 4 vs AirPods 4 ANC strictly from title/model text, NEVER from shared retailer URL slug!)
  if (b === 'apple' || /\b(?:ipad|airpods|apple\s*pencil)\b/i.test(text)) {
    if (/\b(?:ipad|اى\s*باد|آيباد|ايباد)\b/i.test(text) && /\bA16\b/i.test(text) && !/\b(?:air|pro|mini|cellular|5g)\b/i.test(text)) {
      return 'iPad A16 Wi-Fi';
    }
    if (/\bairpods\s*pro\s*(?:3|3rd)\b/i.test(text)) return 'AirPods Pro 3';
    if (/\bairpods\s*pro\s*(?:2|2nd)\b/i.test(text)) return 'AirPods Pro 2';
    if (/\bairpods\s*4\b/i.test(text)) {
      return /\b(?:anc|active\s+noise|noise\s+cancell)/i.test(text) ? 'AirPods 4 ANC' : 'AirPods 4';
    }
    if (/\b(?:apple\s*)?pencil\s*pro\b/i.test(text)) return 'Apple Pencil Pro';
  }

  // Logitech Gaming Peripherals (exact model series — separates G502 HERO wired from G502 X / Lightspeed wireless)
  if (b === 'logitech' || /(?:\blogitech\b|لوجيتك)/i.test(text)) {
    if (/\bG102\b/i.test(text)) return 'G102 LIGHTSYNC Gaming Mouse';
    if (/\bG502\b/i.test(text) && !/\b(?:G502\s*X|wireless|lightspeed|لاسلك)\b/i.test(text)) {
      return 'G502 HERO Gaming Mouse';
    }
    if (/\bG305\b/i.test(text)) return 'G305 LIGHTSPEED Wireless Gaming Mouse';
    if (/\bG29\b/i.test(text)) return 'G29 Driving Force Racing Wheel';
  }

  // Monitors — exact model code + screen size (never mixes 27" and 32")
  if (/\bG55C\b/i.test(text)) {
    if (/\b32\b/.test(text)) return 'Odyssey G5 G55C 32" QHD 165Hz Monitor';
    if (/\b27\b/.test(text)) return 'Odyssey G5 G55C 27" QHD 165Hz Monitor';
  }
  if (/\bG30D\b/i.test(text)) {
    if (/\b32\b/.test(text)) return 'Odyssey G3 G30D 32" FHD 180Hz Monitor';
    if (/\b27\b/.test(text)) return 'Odyssey G3 G30D 27" FHD 180Hz Monitor';
    if (/\b24\b/.test(text)) return 'Odyssey G3 G30D 24" FHD 180Hz Monitor';
  }

  // Exact HP Victus manufacturer part number (e.g. 15-fa2787nr)
  const hpPart = text.match(/\b1[56]-[a-z]{2}\d{4}[a-z]{2}\b/i);
  if (hpPart && /\bvictus\b/i.test(text)) {
    return `Victus ${hpPart[0].toLowerCase()}`;
  }

  return text;
}

/**
 * Normalize canonical model key so minor naming differences match properly
 * e.g. "Samsung Galaxy A55 5G" and "Galaxy A55 5G" under brand "Samsung" -> "samsung-galaxy-a55-5g"
 */
export function buildCanonicalModelSlug(brand, model) {
  const bNorm = normalizeText(brand);
  let mNorm = normalizeText(canonicalizePhoneModel(model));
  if (bNorm && mNorm.startsWith(bNorm + ' ')) {
    mNorm = mNorm.slice(bNorm.length).trim();
  }
  return `${bNorm}-${mNorm}`.replace(/\s+/g, '-').replace(/[^a-z0-9\u0621-\u064A-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
}

/**
 * Validate product-to-retailer URL consistency to catch cloned Shopify `-copy` handles,
 * cross-brand links (e.g. Bosch -> Zanussi, Tornado -> Sokany, LG -> Bosch), wrong model codes
 * (e.g. Haier HSU-18KCROCC -> HSU-18KCRIC), and pre-order placeholder listings.
 */
export function validateOfferUrlConsistency(product, offer) {
  const reasons = [];
  let confidence = 100;

  const urlStr = String(offer?.url || '').trim();
  if (!urlStr) {
    return { valid: false, confidence: 0, reasons: ['missing_url'], isCopySlug: false, isPreOrder: false };
  }

  let slug = '';
  try {
    const parsedUrl = new URL(urlStr);
    if (parsedUrl.protocol !== 'https:') {
      return { valid: false, confidence: 0, reasons: ['non_https_url'], isCopySlug: false, isPreOrder: false };
    }
    slug = decodeURIComponent(parsedUrl.pathname).replace(/\/+$/, '').split('/').pop().toLowerCase();
  } catch {
    return { valid: false, confidence: 0, reasons: ['invalid_url'], isCopySlug: false, isPreOrder: false };
  }

  const slugText = slug.replace(/[-_]+/g, ' ');
  const isCopySlug = /(?:^|-)copy(?:-\d+)?$/.test(slug) || slug.includes('-copy-');
  const isPreOrder = /\bpre[-\s]?order\b/i.test(slug) || /حجز\s*مسبق|طلب\s*مسبق|pre[-\s]?order/i.test(`${product?.name || ''} ${offer?.title || ''}`);

  if (isPreOrder) {
    reasons.push('pre_order_listing');
    confidence -= 60;
  }

  // 1. Cross-brand mismatch check
  const prodBrandRaw = product?.brand || offer?.brand || '';
  const prodBrands = detectBrandsInText(`${prodBrandRaw} ${product?.name || ''} ${offer?.title || ''}`);
  const prodBrandKeys = new Set(prodBrands.map(b => b.key));
  if (prodBrandRaw) {
    const directMatch = BRAND_DICTIONARY.find(
      b => b.key === normalizeText(prodBrandRaw) || normalizeText(b.label) === normalizeText(prodBrandRaw)
    );
    if (directMatch) prodBrandKeys.add(directMatch.key);
  }
  const slugBrands = detectBrandsInText(slugText);
  const slugBrandKeys = new Set(slugBrands.map(b => b.key));

  if (slugBrandKeys.size > 0 && prodBrandKeys.size > 0) {
    const hasOverlap = [...slugBrandKeys].some(k => prodBrandKeys.has(k));
    if (!hasOverlap) {
      reasons.push(`cross_brand_url_mismatch:${[...prodBrandKeys].join(',')}_vs_${[...slugBrandKeys].join(',')}`);
      confidence -= 80;
    }
  }

  // 2. Product-type / appliance-type mismatch check
  const TYPE_RULES = [
    { type: 'washer', titleRe: /غسالة|غساله|\bwash(?:er|ing\s*machine)\b/i, slugRe: /\bwash(?:er|ing)\b/i },
    { type: 'refrigerator', titleRe: /ثلاجة|ثلاجه|\brefrigerator\b/i, slugRe: /\brefrigerator\b/i },
    { type: 'freezer', titleRe: /ديب\s*فريزر|فريزر|\bfreezer\b/i, slugRe: /\bdeep\s*freezer|upright.*freezer\b/i },
    { type: 'oven', titleRe: /فرن|\boven\b/i, slugRe: /\bgas\s*oven|built\s*in.*oven\b/i },
    { type: 'microwave', titleRe: /ميكروويف|\bmicrowave\b/i, slugRe: /\bmicrowave\b/i },
    { type: 'iron', titleRe: /مكواة|مكواه|\bsteam\s*iron\b/i, slugRe: /\bsteam\s*iron\b/i },
    { type: 'vacuum', titleRe: /مكنسة|مكنسه|\bvacuum\b/i, slugRe: /\bvacuum\b/i },
    { type: 'grinder', titleRe: /مفرمة|مفرمه|\bmeat\s*grinder\b/i, slugRe: /\bmeat\s*grinder\b/i },
    { type: 'sandwich_maker', titleRe: /ساندوتش\s*ميكر|\bsandwich\s*maker\b/i, slugRe: /\bsandwich\s*maker\b/i },
    { type: 'tv_mount', titleRe: /حامل\s*تلفزيون|\bwall\s*mount\b/i, slugRe: /\bwall\s*mount\b/i },
    { type: 'receiver', titleRe: /رسيفر|\bsatellite\s*receiver\b/i, slugRe: /\breceiver\b/i },
    { type: 'tv', titleRe: /شاشة\s*سمارت|تلفزيون|\bsmart\s*tv\b/i, slugRe: /\bsmart\s*tv|\b\d{2}\s*inch.*\btv\b/i },
    { type: 'ac', titleRe: /تكييف|\bair\s*conditioner\b/i, slugRe: /\bair\s*conditioner\b/i }
  ];
  const fullTitle = `${product?.name || ''} ${offer?.title || ''}`;
  const titleTypes = new Set(TYPE_RULES.filter(r => r.titleRe.test(fullTitle)).map(r => r.type));
  const slugTypes = new Set(TYPE_RULES.filter(r => r.slugRe.test(slugText)).map(r => r.type));
  if (titleTypes.size > 0 && slugTypes.size > 0) {
    const typeOverlap = [...slugTypes].some(t => titleTypes.has(t));
    if (!typeOverlap) {
      reasons.push(`product_type_url_mismatch:${[...titleTypes].join(',')}_vs_${[...slugTypes].join(',')}`);
      confidence -= 80;
    }
  }

  // 3. Explicit model code / product line conflict check
  const lineTokens = ['victus', 'omnibook', 'vivobook', 'zenbook', 'strix', 'tuf', 'loq'];
  const titleLines = lineTokens.filter(t => new RegExp(`\\b${t}\\b`, 'i').test(fullTitle));
  const slugLines = lineTokens.filter(t => new RegExp(`\\b${t}\\b`, 'i').test(slugText));
  if (titleLines.length > 0 && slugLines.length > 0 && !slugLines.some(l => titleLines.includes(l))) {
    reasons.push(`product_line_url_mismatch:${titleLines.join(',')}_vs_${slugLines.join(',')}`);
    confidence -= 75;
  }

  // Check OmniBook X vs OmniBook 3 or similar alphanumeric model codes (e.g. HSU-18KCROCC vs HSU-18KCRIC, 15-fb3031ne vs 15-fa2103ne, SK-3389 vs SK-13027N)
  const modelCodeRe = /\b([a-z]{1,4}-\d{2,5}[a-z0-9]*|\d{2}-[a-z]{2}\d{4}[a-z]{2}|[a-z]{2,4}\d{3,6}[a-z0-9]{1,4})\b/gi;
  const ignoreCodes = new Set(['usb-c', 'wi-fi', 'wi-fi6e', '4k', '2k', '3k', 'm-2', 'gen3', 'gen4', 'pcie5', 'ddr5', 'lpddr5x', '144hz', '120hz', '165hz', '240hz', '1500r']);
  const titleCodes = [...new Set((fullTitle.toLowerCase().match(modelCodeRe) || []).filter(c => !ignoreCodes.has(c)))];
  const slugCodes = [...new Set((slug.match(modelCodeRe) || []).filter(c => !ignoreCodes.has(c)))];
  if (titleCodes.length > 0 && slugCodes.length > 0) {
    const normCode = c => c.replace(/-/g, '');
    const tSet = new Set(titleCodes.map(normCode));
    const sSet = new Set(slugCodes.map(normCode));
    const hasShared = [...tSet].some(tc => [...sSet].some(sc => sc === tc || sc.includes(tc) || tc.includes(sc)));
    if (!hasShared && isCopySlug) {
      reasons.push(`model_code_url_mismatch:${titleCodes[0]}_vs_${slugCodes[0]}`);
      confidence -= 70;
    } else if (!hasShared && titleCodes.some(tc => slugCodes.some(sc => tc.slice(0, 3) === sc.slice(0, 3) && tc !== sc))) {
      reasons.push(`model_code_url_mismatch:${titleCodes[0]}_vs_${slugCodes[0]}`);
      confidence -= 70;
    }
  }

  // 4. Phone variant & capacity mismatch checks
  if ((product?.category || offer?.category) === 'phones') {
    const prodSt = String(product?.storage || offer?.storage || '').toLowerCase();
    const slugStorages = [...new Set((slug.match(/(?:^|[-_])(64gb|128gb|256gb|512gb|1tb|2tb)(?:[-_]|$)/g) || []).map(x => x.replace(/[-_]/g, '')))];
    if (prodSt && slugStorages.length > 0 && !slugStorages.includes(prodSt)) {
      reasons.push(`storage_slug_mismatch:${prodSt}_vs_${slugStorages.join(',')}`);
      confidence -= 45;
    }
    // Pro vs non-Pro / Pro Max vs Pro
    const titleIsPro = /\bpro\b|برو/i.test(fullTitle);
    const titleIsMax = /\bpro\s*max\b|برو\s*ماكس/i.test(fullTitle);
    if (titleIsMax && /\bpro\b/.test(slugText) && !/\bmax\b/.test(slugText)) {
      reasons.push('variant_slug_missing_max');
      confidence -= 45;
    }
    if (titleIsPro && slugStorages.length > 0 && !/\bpro\b/.test(slugText)) {
      reasons.push('variant_slug_missing_pro');
      confidence -= 55;
    }
  }

  // 5. Suspicious Dream 2000 `-copy` or bogus transliterated listing check
  if (isCopySlug) {
    reasons.push('copy_slug_detected');
    if (/\b(?:iphone-duo|iphone-18-pro)\b/i.test(slug)) {
      reasons.push('unverified_cloned_placeholder_listing');
      confidence -= 60;
    } else {
      confidence -= 25;
    }
  }

  // Any hard structural mismatch (< 60 confidence) fails verification
  const valid = confidence >= 60 && !isPreOrder && !reasons.some(r =>
    r.startsWith('cross_brand_') ||
    r.startsWith('product_type_') ||
    r.startsWith('product_line_') ||
    r.startsWith('model_code_') ||
    r.startsWith('storage_slug_') ||
    r.startsWith('variant_slug_') ||
    r === 'unverified_cloned_placeholder_listing'
  );

  return {
    valid,
    confidence: Math.max(0, confidence),
    reasons,
    isCopySlug,
    isPreOrder
  };
}

/**
 * Build deterministic Variant Key for product matching.
 * Separates storage capacities, conditions, and warranty types when they affect comparison.
 */
export function buildVariantIdentity(record) {
  const category = classifyTechCategory(record.title || record.name || '', record.category || 'phones');
  const parsed = parsePhoneSpec(record.title || record.name, {
    category,
    brand: record.brand,
    model: record.model,
    storage: record.storage,
    ram: record.ram,
    condition: record.condition,
    warranty: record.warranty,
    warrantyVerified: record.warrantyVerified,
    shippingNote: record.shippingNote,
    merchantId: record.merchantId
  });

  const gtin = record.gtin ? String(record.gtin).trim().replace(/[^0-9]/g, '') : null;
  const hasValidGtin = gtin && (gtin.length === 8 || gtin.length === 12 || gtin.length === 13 || gtin.length === 14);

  const canonicalModel =
    category === 'fashion'
      ? String(parsed.model || record.title || record.name || '').replace(/\bDefault\s+Title\b/gi, ' ').replace(/\s+/g, ' ').trim()
      : category !== 'phones'
        ? canonicalizeNonPhoneModel(parsed.brand, parsed.model || record.title || record.name, category)
        : parsed.model;
  parsed.model = canonicalModel;

  const modelSlug = buildCanonicalModelSlug(parsed.brand, parsed.model);
  const storagePart = parsed.storage ? parsed.storage.toLowerCase() : 'std';
  const ramPart = category === 'phones' && parsed.ram ? `:${parsed.ram.toLowerCase()}` : '';
  const conditionPart = parsed.condition || 'new';
  // Preserve stable variantKey namespace for existing indexed URLs while strictly separating
  // international / none from standard/local tiers and tracking warrantyVerified honestly on offers/products.
  const warrantyKeyPart =
    parsed.warranty === 'international' || parsed.warranty === 'none'
      ? parsed.warranty
      : 'local_official';

  // For phones, missing storage OR contradictory RAM/storage specs are ambiguous -> quarantine to pendingReview!
  const isAmbiguous =
    Boolean(parsed.hasSpecConflict) ||
    (category === 'phones' && !parsed.storage && !hasValidGtin) ||
    !parsed.model ||
    parsed.brand === 'Generic';

  // For fashion items with numeric Shopify product handles (e.g. Town Team /products/5638807011),
  // preserve the numeric handle discriminator so distinct designs sharing a generic title never collide.
  let fashionHandlePart = '';
  if (category === 'fashion' && !hasValidGtin && record.url) {
    try {
      const handle = new URL(record.url).pathname.replace(/\/+$/, '').split('/').pop() || '';
      if (/^\d{5,}$/.test(handle)) {
        fashionHandlePart = `:${handle}`;
      }
    } catch {
      fashionHandlePart = '';
    }
  }

  const variantKey = hasValidGtin
    ? `gtin:${gtin}:${conditionPart}:${warrantyKeyPart}`
    : `spec:${category}:${modelSlug}${fashionHandlePart}:${storagePart}:${conditionPart}:${warrantyKeyPart}${ramPart}`;

  // Build clean displayTitle without duplicated brand names or meaningless suffixes like "Default Title"
  let cleanBaseModel = String(parsed.model || '')
    .replace(/\bDefault\s+Title\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const brandLower = String(parsed.brand || '').toLowerCase();
  const modelAlreadyHasBrand =
    brandLower &&
    brandLower !== 'generic' &&
    (cleanBaseModel.toLowerCase().startsWith(brandLower) ||
      new RegExp(`(?:^|\\s)${escapeRegExp(brandLower)}(?:\\s|®|™|$)`, 'i').test(cleanBaseModel));
  const titleHead =
    parsed.brand !== 'Generic' && !modelAlreadyHasBrand ? `${parsed.brand} ${cleanBaseModel}` : cleanBaseModel;

  const displayTitle = [
    titleHead.replace(/\b([a-zA-Z]+)\s+\1\b/gi, '$1').trim(),
    parsed.storage ? parsed.storage : null,
    parsed.ram ? `(رام ${parsed.ram})` : null,
    conditionPart === 'used' ? '— مستعمل' : conditionPart === 'refurbished' ? '— مجدد' : null,
    parsed.warranty === 'international' ? '— ضمان دولي' : null
  ]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    variantKey,
    gtin: hasValidGtin ? gtin : null,
    category,
    brand: parsed.brand,
    model: cleanBaseModel,
    modelSlug,
    storage: parsed.storage,
    ram: parsed.ram,
    condition: conditionPart,
    warranty: parsed.warranty,
    warrantyVerified: parsed.warrantyVerified,
    displayTitle,
    isAmbiguous,
    ambiguityReason: isAmbiguous
      ? parsed.hasSpecConflict
        ? parsed.specConflictReason
        : category === 'phones' && !parsed.storage
          ? 'سعة التخزين غير محددة لنسخة الموبايل'
          : 'بيانات العلامة أو رقم الموديل غير مكتملة'
      : null
  };
}

/**
 * Deterministic Offer Deduplication Key:
 * Combines source/merchantId + sellerId + offerId
 */
export function buildOfferKey(offer) {
  const merchantId = String(offer.merchantId || offer.retailerId || normalizeText(offer.retailer)).trim();
  const sellerId = String(offer.sellerId || offer.sellerName || 'direct').trim().toLowerCase();
  const rawOfferId = String(offer.offerId || offer.sku || offer.url || '').trim();
  return `${merchantId}::${sellerId}::${rawOfferId}`;
}

/**
 * Enrich & Normalize Merchant Record to Unified Registry Contract
 */
export function upgradeMerchantRecord(raw) {
  const id = String(raw.id || normalizeText(raw.name).replace(/\s+/g, '-')).trim();
  const name = String(raw.name || '').trim();
  const categories = Array.isArray(raw.categories)
    ? raw.categories
    : raw.category
      ? [raw.category === 'electronics' ? 'phones' : raw.category, raw.category].filter((v, i, a) => a.indexOf(v) === i)
      : ['phones'];

  // Infer merchant type accurately
  let merchantType = raw.merchantType;
  if (!merchantType) {
    if (raw.parentMerchantId && raw.branchId) merchantType = 'branch';
    else if (raw.parentMerchantId && raw.sellerId) merchantType = 'marketplace_seller';
    else if (raw.category === 'marketplace') merchantType = 'marketplace';
    else if (raw.category === 'telecom') merchantType = 'telecom_operator';
    else if (raw.category === 'classifieds') merchantType = 'classifieds_platform';
    else if (!raw.website) merchantType = 'local_dealer';
    else merchantType = 'retail_chain';
  }

  const governorates = Array.isArray(raw.governorates) && raw.governorates.length > 0
    ? raw.governorates
    : raw.website
      ? ['كل المحافظات']
      : ['القاهرة', 'الجيزة'];

  const status = MERCHANT_STATUSES[raw.status] ? raw.status : 'candidate';

  return {
    id,
    name,
    nameAr: raw.nameAr || name,
    normalizedName: normalizeText(name),
    category: raw.category || categories[0] || 'electronics',
    categories,
    website: raw.website || null,
    normalizedDomain: normalizeDomain(raw.website),
    salesChannel: raw.salesChannel || (raw.website ? 'website' : 'offline_or_social'),
    governorates,
    merchantType,
    parentMerchantId: raw.parentMerchantId || null,
    branchId: raw.branchId || null,
    sellerId: raw.sellerId || null,
    status,
    verificationState: raw.verificationState || (status === 'active' ? 'verified' : 'unverified'),
    priceSource: raw.priceSource || null,
    sourceConfig: raw.sourceConfig || null,
    staleThresholdHours: Number(raw.staleThresholdHours || 48),
    lastReviewedAt: raw.lastReviewedAt || null,
    lastSuccessAt: raw.lastSuccessAt || null,
    failureReason: raw.failureReason || null
  };
}

/**
 * Merge new merchant candidates into registry with strict deduplication
 * - Detects duplicates by id, normalizedName, or normalizedDomain
 * - Separates parent store from branch and marketplace seller
 * - Does not count branches or duplicate entries as independent merchants in coverage stats
 */
export function mergeMerchantsRegistry(existingList, newEntries) {
  const upgradedExisting = existingList.map(upgradeMerchantRecord);
  const byId = new Map();
  const byName = new Map();
  const byDomain = new Map();

  for (const m of upgradedExisting) {
    byId.set(m.id, m);
    if (!m.parentMerchantId) {
      byName.set(m.normalizedName, m);
      if (m.normalizedDomain) byDomain.set(m.normalizedDomain, m);
    }
  }

  const accepted = [];
  const duplicates = [];
  const rejected = [];

  for (const raw of newEntries) {
    if (!raw || !raw.name) {
      rejected.push({ raw, reason: 'اسم التاجر مفقود' });
      continue;
    }
    const candidate = upgradeMerchantRecord(raw);

    // If it's an independent store (not explicitly a branch or marketplace seller)
    const isSubEntity = Boolean(candidate.parentMerchantId || candidate.merchantType === 'branch' || candidate.merchantType === 'marketplace_seller');

    if (byId.has(candidate.id)) {
      duplicates.push({ candidate, matchedBy: 'id', existingId: candidate.id });
      continue;
    }
    if (!isSubEntity && byName.has(candidate.normalizedName)) {
      duplicates.push({ candidate, matchedBy: 'normalizedName', existingId: byName.get(candidate.normalizedName).id });
      continue;
    }
    if (!isSubEntity && candidate.normalizedDomain && byDomain.has(candidate.normalizedDomain)) {
      duplicates.push({ candidate, matchedBy: 'domain', existingId: byDomain.get(candidate.normalizedDomain).id });
      continue;
    }

    byId.set(candidate.id, candidate);
    if (!isSubEntity) {
      byName.set(candidate.normalizedName, candidate);
      if (candidate.normalizedDomain) byDomain.set(candidate.normalizedDomain, candidate);
    }
    upgradedExisting.push(candidate);
    accepted.push(candidate);
  }

  return {
    merchants: upgradedExisting,
    report: {
      totalAfterMerge: upgradedExisting.length,
      acceptedCount: accepted.length,
      duplicateCount: duplicates.length,
      rejectedCount: rejected.length,
      accepted,
      duplicates,
      rejected
    }
  };
}

/**
 * Compute accurate coverage report by Governorate, Category, and Status.
 * Excludes branches and marketplace sub-sellers from independent merchant headcount!
 */
export function computeCoverageReport(merchants) {
  const normalized = merchants.map(upgradeMerchantRecord);
  const independentMerchants = normalized.filter(
    m => !m.parentMerchantId && m.merchantType !== 'branch' && m.merchantType !== 'marketplace_seller'
  );
  const branches = normalized.filter(m => m.merchantType === 'branch');
  const marketplaceSellers = normalized.filter(m => m.merchantType === 'marketplace_seller');

  const byStatus = {};
  for (const k of Object.keys(MERCHANT_STATUSES)) byStatus[k] = 0;

  const byCategory = {};
  for (const c of CATEGORIES) {
    byCategory[c.id] = {
      categoryId: c.id,
      nameAr: c.nameAr,
      totalIndependent: 0,
      activeWithPriceSource: 0,
      readyForImport: 0,
      candidate: 0,
      pausedOrFailed: 0
    };
  }

  const byGovernorate = {};
  for (const gov of EGYPT_GOVERNORATES) {
    byGovernorate[gov] = { governorate: gov, totalIndependent: 0, activeWithPriceSource: 0 };
  }

  for (const m of independentMerchants) {
    byStatus[m.status] = (byStatus[m.status] || 0) + 1;
    const isActiveSource = m.status === 'active' && Boolean(m.priceSource);

    for (const cat of m.categories) {
      const allowedCoverageCats = new Set([...VALID_TECH_CATEGORIES, 'marketplace', 'telecom']);
      if (!allowedCoverageCats.has(cat)) {
        continue;
      }
      if (!byCategory[cat]) {
        const catMeta = CATEGORIES.find(c => c.id === cat);
        const catNameAr =
          catMeta?.nameAr ||
          (cat === 'marketplace'
            ? 'الأسواق الكبرى (Marketplace)'
            : cat === 'telecom'
              ? 'شركات الاتصالات (Telecom)'
              : cat);
        byCategory[cat] = {
          categoryId: cat,
          nameAr: catNameAr,
          totalIndependent: 0,
          activeWithPriceSource: 0,
          readyForImport: 0,
          candidate: 0,
          pausedOrFailed: 0
        };
      }
      byCategory[cat].totalIndependent += 1;
      if (isActiveSource) byCategory[cat].activeWithPriceSource += 1;
      else if (m.status === 'ready_for_import') byCategory[cat].readyForImport += 1;
      else if (m.status === 'paused') byCategory[cat].pausedOrFailed += 1;
      else byCategory[cat].candidate += 1;
    }

    for (const gov of m.governorates) {
      if (!byGovernorate[gov]) {
        byGovernorate[gov] = { governorate: gov, totalIndependent: 0, activeWithPriceSource: 0 };
      }
      byGovernorate[gov].totalIndependent += 1;
      if (isActiveSource) byGovernorate[gov].activeWithPriceSource += 1;
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalRecordsInFile: normalized.length,
      independentMerchantsCount: independentMerchants.length,
      branchesCount: branches.length,
      marketplaceSellersCount: marketplaceSellers.length,
      activeMerchantsWithVerifiedSource: independentMerchants.filter(m => m.status === 'active' && m.priceSource).length,
      candidateMerchantsCount: byStatus.candidate || 0,
      verifyingMerchantsCount: byStatus.verifying || 0,
      readyForImportCount: byStatus.ready_for_import || 0,
      pausedMerchantsCount: byStatus.paused || 0,
      noSourceMerchantsCount: byStatus.no_source || 0
    },
    byStatus,
    byCategory: Object.values(byCategory),
    byGovernorate: Object.values(byGovernorate).filter(g => g.totalIndependent > 0)
  };
}

/**
 * Validate a single raw offer record before accepting into catalog
 */
export function validateRawOffer(raw, rowIndex = 0) {
  const errors = [];

  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: [`صف ${rowIndex + 1}: بيانات غير صالحة`] };
  }

  const merchantId = String(raw.merchantId || raw.retailerId || '').trim();
  const retailer = String(raw.retailer || raw.merchantName || merchantId).trim();
  if (!merchantId && !retailer) {
    errors.push('معرّف التاجر أو اسم المتجر مطلوب');
  }

  const title = String(raw.title || raw.name || '').trim();
  if (!title) {
    errors.push('اسم المنتج مطلوب');
  }

  // Validate URL (must be valid https:// URL)
  const urlStr = String(raw.url || '').trim();
  let cleanUrl = null;
  try {
    const parsedUrl = new URL(urlStr);
    if (parsedUrl.protocol !== 'https:') {
      errors.push('رابط العرض يجب أن يبدأ بـ https://');
    } else {
      cleanUrl = parsedUrl.href;
    }
  } catch {
    errors.push('رابط العرض غير صالح');
  }

  // Validate Currency (must be EGP)
  const currency = String(raw.currency || 'EGP').trim().toUpperCase();
  if (currency !== 'EGP' && currency !== 'ج.م') {
    errors.push(`العملة غير مدعومة (${currency}) — يجب أن تكون بالجنيه المصري EGP`);
  }

  // Availability state
  const availability = raw.availability
    ? String(raw.availability).trim()
    : raw.available === false || String(raw.available).toLowerCase() === 'false'
      ? 'out_of_stock'
      : 'in_stock';

  if (!OFFER_AVAILABILITY[availability]) {
    errors.push(`حالة التوفر غير معروفة: ${availability}`);
  }

  // Cash price validation
  const rawCashPrice = raw.cashPrice !== undefined && raw.cashPrice !== '' ? raw.cashPrice : raw.price;
  const cashPrice = rawCashPrice !== null && rawCashPrice !== undefined && rawCashPrice !== '' ? Number(rawCashPrice) : null;

  const nonPricedAvailabilities = new Set(['price_unavailable', 'verification_failed', 'unavailable', 'unknown']);
  if (!nonPricedAvailabilities.has(availability)) {
    if (cashPrice === null || Number.isNaN(cashPrice) || cashPrice <= 0) {
      errors.push('السعر النقدي بالجنيه المصري يجب أن يكون رقمًا موجبًا أكبر من صفر');
    }
  } else if (cashPrice !== null && (Number.isNaN(cashPrice) || cashPrice < 0)) {
    errors.push('السعر النقدي غير صالح');
  }

  // Reject if someone tried to pass installment-only price as cashPrice without cashPrice
  if (raw.isInstallmentOnly === true || String(raw.priceType || '').toLowerCase() === 'installment') {
    errors.push('لا يُقبل سعر التقسيط أو السعر المشروط كسعر نقدي أساسي للمقارنة');
  }

  // CheckedAt timestamp
  const checkedAtRaw = raw.checkedAt || new Date().toISOString();
  const checkedDate = new Date(checkedAtRaw);
  if (Number.isNaN(checkedDate.getTime())) {
    errors.push('توقيت التحقق checkedAt غير صالح');
  }

  // Category validation (all 7 supported comprehensive categories including tech, appliances & fashion)
  const categoryRaw = String(raw.category || 'phones').trim().toLowerCase();
  const resolvedCategory = resolveCategoryId(categoryRaw);
  if (!resolvedCategory || !VALID_TECH_CATEGORIES.has(resolvedCategory)) {
    errors.push(`فئة المنتج غير مدعومة (${categoryRaw}) — منصة PriceHub Egypt تدعم الموبايلات واللابتوب والتابلت والألعاب والأجهزة المنزلية والأزياء`);
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const shippingCost =
    raw.shippingCost !== undefined && raw.shippingCost !== null && raw.shippingCost !== ''
      ? Number(raw.shippingCost)
      : null;

  const installmentMonthly =
    raw.installmentMonthly !== undefined && raw.installmentMonthly !== null && raw.installmentMonthly !== ''
      ? Number(raw.installmentMonthly)
      : null;

  const cleanImageUrl = sanitizeImageUrl(raw.imageUrl || raw.image || raw.featuredImage || null);
  const rawImageList = Array.isArray(raw.images) ? raw.images : [];
  const cleanImages = [...new Set([cleanImageUrl, ...rawImageList.map(sanitizeImageUrl)].filter(Boolean))].slice(0, 4);

  const warrantyInfo = resolveWarrantyInfo({
    warranty: raw.warranty,
    title,
    shippingNote: raw.shippingNote,
    merchantId: merchantId || normalizeText(retailer).replace(/\s+/g, '-'),
    category: resolvedCategory || 'phones',
    warrantyVerified: raw.warrantyVerified
  });

  return {
    valid: true,
    offer: {
      merchantId: merchantId || normalizeText(retailer).replace(/\s+/g, '-'),
      retailer: retailer || merchantId,
      sellerId: raw.sellerId ? String(raw.sellerId).trim() : null,
      sellerName: raw.sellerName ? String(raw.sellerName).trim() : null,
      branchId: raw.branchId ? String(raw.branchId).trim() : null,
      offerId: String(raw.offerId || raw.sku || cleanUrl).trim(),
      sku: raw.sku ? String(raw.sku).trim() : null,
      gtin: raw.gtin ? String(raw.gtin).trim() : null,
      category: resolvedCategory || 'phones',
      title,
      rawTitle: raw.rawTitle ? String(raw.rawTitle).trim() : title,
      brand: raw.brand ? String(raw.brand).trim() : null,
      model: raw.model ? String(raw.model).trim() : null,
      storage: raw.storage ? String(raw.storage).trim() : null,
      ram: raw.ram ? String(raw.ram).trim() : null,
      color: raw.color ? String(raw.color).trim() : null,
      condition: normalizeCondition(raw.condition),
      warranty: warrantyInfo.warranty,
      warrantyVerified: warrantyInfo.warrantyVerified,
      cashPrice: cashPrice,
      price: cashPrice, // backward compatible with starter catalog.js
      currency: 'EGP',
      shippingCost: shippingCost !== null && !Number.isNaN(shippingCost) ? shippingCost : null,
      shippingNote: raw.shippingNote ? String(raw.shippingNote).trim() : null,
      installmentMonthly: installmentMonthly !== null && !Number.isNaN(installmentMonthly) ? installmentMonthly : null,
      installmentMonths: raw.installmentMonths ? Number(raw.installmentMonths) : null,
      installmentNote: raw.installmentNote ? String(raw.installmentNote).trim() : null,
      couponCode: raw.couponCode ? String(raw.couponCode).trim() : null,
      couponDiscountEgp: raw.couponDiscountEgp ? Number(raw.couponDiscountEgp) : null,
      availability,
      available: availability === 'in_stock', // backward compatible boolean
      url: cleanUrl,
      imageUrl: cleanImageUrl,
      ...(cleanImages.length > 1 ? { images: cleanImages } : {}),
      region: String(raw.region || 'كل المحافظات').trim(),
      checkedAt: checkedDate.toISOString(),
      sourceType: String(raw.sourceType || 'merchant_csv').trim(),
      isStale: Boolean(raw.isStale || false),
      staleReason: raw.staleReason || null
    }
  };
}

/**
 * Ingest a batch of raw offers into an existing catalog safely:
 * - Validates each row
 * - Deduplicates within the same batch and against existing offers by OfferKey (merchantId + sellerId + offerId)
 * - Routes ambiguous variants (e.g. phone missing storage) to pendingReview queue
 * - Appends to priceHistory ONLY when cashPrice changes
 * - Updates checkedAt on every valid read
 * - Preserves existing offers from failed sources and marks them as stale (`isStale: true`, or `verification_failed`)
 */
export function ingestOffersBatch({
  existingCatalog = [],
  existingPendingReview = [],
  rawOffers = [],
  failedSources = [], // Array of { merchantId, reason, failedAt }
  staleAfterHours = 48
}) {
  // Deep clone existing catalog so we never mutate in place if validation aborts
  const catalogMap = new Map();
  for (const item of existingCatalog) {
    const key = item.variantKey || item.id;
    catalogMap.set(key, structuredClone(item));
  }

  const pendingReview = [...structuredClone(existingPendingReview)];
  const seenInBatch = new Set();

  const stats = {
    startedAt: new Date().toISOString(),
    totalRows: rawOffers.length,
    acceptedRows: 0,
    rejectedRows: 0,
    duplicateRowsInBatch: 0,
    updatedOffers: 0,
    newOffers: 0,
    priceChangesRecorded: 0,
    pendingReviewCount: 0,
    staleOffersMarked: 0,
    errors: [],
    sourceStatuses: {}
  };

  for (let i = 0; i < rawOffers.length; i++) {
    const raw = rawOffers[i];
    const validation = validateRawOffer(raw, i);
    if (!validation.valid) {
      stats.rejectedRows += 1;
      stats.errors.push({ row: i + 1, errors: validation.errors, raw });
      continue;
    }

    const offer = validation.offer;
    const offerKey = buildOfferKey(offer);

    if (seenInBatch.has(offerKey)) {
      stats.duplicateRowsInBatch += 1;
      continue;
    }
    seenInBatch.add(offerKey);

    const identity = buildVariantIdentity(offer);
    if (identity.isAmbiguous) {
      stats.pendingReviewCount += 1;
      // Avoid duplicating identical pending review offerKey
      const existingPendingIdx = pendingReview.findIndex(p => p.offerKey === offerKey);
      const reviewEntry = {
        offerKey,
        reason: identity.ambiguityReason,
        detectedIdentity: identity,
        offer,
        flaggedAt: new Date().toISOString()
      };
      if (existingPendingIdx >= 0) {
        pendingReview[existingPendingIdx] = reviewEntry;
      } else {
        pendingReview.push(reviewEntry);
      }
      continue;
    }

    const existingForUrlCheck = catalogMap.get(identity.variantKey);
    const urlCheck = validateOfferUrlConsistency(
      existingForUrlCheck || {
        id: identity.variantKey,
        variantKey: identity.variantKey,
        name: identity.canonicalTitle || offer.title,
        brand: identity.brand || offer.brand,
        category: identity.category,
        storage: identity.storage || offer.storage
      },
      offer
    );
    if (!urlCheck.valid) {
      stats.pendingReviewCount += 1;
      const existingPendingIdx = pendingReview.findIndex(p => p.offerKey === offerKey);
      const reviewEntry = {
        offerKey,
        reason: `url_identity_mismatch:${(urlCheck.reasons || []).join(',')}`,
        detectedIdentity: identity,
        offer,
        flaggedAt: new Date().toISOString()
      };
      if (existingPendingIdx >= 0) {
        pendingReview[existingPendingIdx] = reviewEntry;
      } else {
        pendingReview.push(reviewEntry);
      }
      continue;
    }

    stats.acceptedRows += 1;
    stats.sourceStatuses[offer.merchantId] = {
      merchantId: offer.merchantId,
      retailer: offer.retailer,
      status: 'ok',
      lastCheckedAt: offer.checkedAt
    };

    let targetVariantKey = identity.variantKey;
    let productVariant = catalogMap.get(targetVariantKey);

    // Cross-store RAM-omission reconciliation (phones only):
    // 1) If incoming offer omits RAM (ram === null) and catalogMap has UNIQUELY ONE variant with exact same model+storage+condition+warranty,
    //    merge cleanly into that variant (never merges if 2+ distinct RAM tiers exist, e.g. 6GB vs 8GB).
    if (!productVariant && identity.category === 'phones' && !identity.ram && identity.storage) {
      const sameSpecVariants = [...catalogMap.values()].filter(
        v =>
          v.category === identity.category &&
          v.modelSlug === identity.modelSlug &&
          v.storage === identity.storage &&
          v.condition === identity.condition &&
          v.warranty === identity.warranty
      );
      if (sameSpecVariants.length === 1) {
        productVariant = sameSpecVariants[0];
        targetVariantKey = productVariant.variantKey;
      }
    }

    // 2) Conversely, if incoming offer HAS explicit RAM and an existing variant with the exact same model+storage+condition+warranty
    //    has ram === null, migrate that ram-less variant into the explicit-RAM key so both stores compare side by side.
    if (identity.category === 'phones' && identity.ram && identity.storage) {
      const ramlessKey = `spec:${identity.category}:${identity.modelSlug}:${identity.storage.toLowerCase()}:${identity.condition}:${identity.warranty}`;
      const ramlessVariant = catalogMap.get(ramlessKey);
      if (ramlessVariant && !ramlessVariant.ram && ramlessKey !== targetVariantKey) {
        if (!productVariant) {
          ramlessVariant.id = targetVariantKey;
          ramlessVariant.variantKey = targetVariantKey;
          ramlessVariant.ram = identity.ram;
          ramlessVariant.name = identity.displayTitle;
          catalogMap.delete(ramlessKey);
          catalogMap.set(targetVariantKey, ramlessVariant);
          productVariant = ramlessVariant;
        } else {
          for (const oldOff of ramlessVariant.offers || []) {
            const oldKey = buildOfferKey(oldOff);
            if (!productVariant.offers.some(o => buildOfferKey(o) === oldKey)) {
              productVariant.offers.push(oldOff);
            }
          }
          catalogMap.delete(ramlessKey);
        }
      }
    }

    // P1 Data Integrity: If a variant already exists for this model+storage with an explicit RAM (e.g. 8GB)
    // and the incoming offer specifies a different explicit RAM (e.g. 12GB), separate them into distinct variants
    // so two different hardware RAM configurations are never merged under one price comparison.
    if (
      productVariant &&
      identity.ram &&
      productVariant.ram &&
      identity.ram.toUpperCase() !== productVariant.ram.toUpperCase()
    ) {
      const storagePart = identity.storage ? identity.storage.toLowerCase() : 'std';
      const ramPart = identity.ram.toLowerCase();
      targetVariantKey = `spec:${identity.category}:${identity.modelSlug}:${storagePart}-${ramPart}:${identity.condition}:${identity.warranty}`;
      productVariant = catalogMap.get(targetVariantKey);
    }

    // Sync context-verified normalized specs onto the offer record itself while preserving rawTitle untouched
    offer.rawTitle = offer.rawTitle || offer.title;
    offer.brand = identity.brand;
    offer.model = identity.model;
    offer.storage = identity.storage;
    offer.ram = identity.ram;
    offer.condition = identity.condition;
    offer.warranty = identity.warranty;
    offer.warrantyVerified = identity.warrantyVerified;

    if (!productVariant) {
      productVariant = {
        id: targetVariantKey,
        variantKey: targetVariantKey,
        name: identity.displayTitle,
        category: identity.category,
        brand: identity.brand,
        model: identity.model,
        modelSlug: identity.modelSlug,
        gtin: identity.gtin,
        storage: identity.storage,
        ram: identity.ram,
        condition: identity.condition,
        warranty: identity.warranty,
        warrantyVerified: identity.warrantyVerified,
        offers: []
      };
      catalogMap.set(targetVariantKey, productVariant);
    } else {
      if (!productVariant.ram && identity.ram) productVariant.ram = identity.ram;
    }

    // Relocate any stale copy of this exact offerKey or URL from another variant (prevents dup URLs when matching rules improve)
    let relocatedPrevOffer = null;
    for (const [otherKey, otherVariant] of catalogMap.entries()) {
      if (otherKey === targetVariantKey) continue;
      const idx = (otherVariant.offers || []).findIndex(
        o => buildOfferKey(o) === offerKey || (offer.url && o.url === offer.url)
      );
      if (idx >= 0) {
        const [removed] = otherVariant.offers.splice(idx, 1);
        if (!relocatedPrevOffer) relocatedPrevOffer = removed;
      }
    }

    const existingOfferIdx = productVariant.offers.findIndex(
      o => buildOfferKey(o) === offerKey || (offer.url && o.url === offer.url)
    );
    if (existingOfferIdx >= 0 || relocatedPrevOffer) {
      const prevOffer = existingOfferIdx >= 0 ? productVariant.offers[existingOfferIdx] : relocatedPrevOffer;
      const history = Array.isArray(prevOffer.priceHistory) ? [...prevOffer.priceHistory] : [];

      // Record price history ONLY when cashPrice actually changes
      const lastRecordedPrice = history.length > 0 ? history[history.length - 1].cashPrice : prevOffer.cashPrice;
      if (
        offer.cashPrice !== null &&
        lastRecordedPrice !== offer.cashPrice
      ) {
        history.push({
          cashPrice: offer.cashPrice,
          checkedAt: offer.checkedAt,
          availability: offer.availability
        });
        stats.priceChangesRecorded += 1;
      }

      const mergedOffer = {
        ...prevOffer,
        ...offer,
        imageUrl: offer.imageUrl || prevOffer.imageUrl || null,
        offerKey,
        isStale: false,
        staleReason: null,
        firstSeenAt: prevOffer.firstSeenAt || prevOffer.checkedAt,
        priceHistory: history
      };
      if (existingOfferIdx >= 0) {
        productVariant.offers[existingOfferIdx] = mergedOffer;
      } else {
        productVariant.offers.push(mergedOffer);
      }
      stats.updatedOffers += 1;
    } else {
      const initialHistory =
        offer.cashPrice !== null
          ? [{ cashPrice: offer.cashPrice, checkedAt: offer.checkedAt, availability: offer.availability }]
          : [];
      productVariant.offers.push({
        ...offer,
        offerKey,
        isStale: false,
        staleReason: null,
        firstSeenAt: offer.checkedAt,
        priceHistory: initialHistory
      });
      stats.newOffers += 1;
    }
  }

  // Handle failed sources: retain last reading, mark as stale or verification_failed
  const failedMap = new Map();
  for (const f of failedSources) {
    failedMap.set(f.merchantId, f);
    stats.sourceStatuses[f.merchantId] = {
      merchantId: f.merchantId,
      status: 'failed',
      reason: f.reason || 'تعذّر الاتصال بالمصدر',
      failedAt: f.failedAt || new Date().toISOString()
    };
  }

  const nowMs = Date.now();
  for (const variant of catalogMap.values()) {
    for (const offer of variant.offers) {
      const failedInfo = failedMap.get(offer.merchantId);
      const ageHours = (nowMs - new Date(offer.checkedAt).getTime()) / (1000 * 3600);
      if (failedInfo) {
        offer.isStale = true;
        offer.staleReason = failedInfo.reason || 'تعذّر التحقق في آخر محاولة تحديث';
        offer.lastFailedCheckAt = failedInfo.failedAt || new Date().toISOString();
        stats.staleOffersMarked += 1;
      } else if (ageHours > staleAfterHours) {
        offer.isStale = true;
        offer.staleReason = `مرّ أكثر من ${staleAfterHours} ساعة على آخر تحقق`;
      }
    }

    // Deduplicate identical URLs within the same variant (e.g. repeated JSON-LD blocks on one product page)
    const bestByUrl = new Map();
    const dedupedOffers = [];
    for (const offer of variant.offers) {
      const uKey = offer.url ? `${offer.merchantId}::${offer.url}` : null;
      if (!uKey) {
        dedupedOffers.push(offer);
        continue;
      }
      const prev = bestByUrl.get(uKey);
      if (!prev) {
        bestByUrl.set(uKey, offer);
        dedupedOffers.push(offer);
      } else {
        const prevFresh = !prev.isStale && prev.available !== false;
        const currFresh = !offer.isStale && offer.available !== false;
        const shouldReplace =
          (!prevFresh && currFresh) ||
          (prevFresh === currFresh && Date.parse(offer.checkedAt || 0) > Date.parse(prev.checkedAt || 0));
        if (shouldReplace) {
          const idx = dedupedOffers.indexOf(prev);
          if (idx >= 0) dedupedOffers[idx] = offer;
          bestByUrl.set(uKey, offer);
        }
      }
    }
    variant.offers = dedupedOffers;

    // Sort offers within each variant: available cash offers lowest first, then out of stock / unavailable
    variant.offers.sort((a, b) => {
      if (a.available !== b.available) return a.available ? -1 : 1;
      const pa = a.cashPrice ?? Number.MAX_SAFE_INTEGER;
      const pb = b.cashPrice ?? Number.MAX_SAFE_INTEGER;
      return pa - pb;
    });

    // Recompute parent variant warranty honestly: never claim local_official unless ALL offers (or cheapest verified offer) confirm it
    if (variant.warranty !== 'international' && variant.warranty !== 'store_warranty' && variant.warranty !== 'none') {
      const relevantOffers = variant.offers.filter(o => o.available !== false);
      const pool = relevantOffers.length > 0 ? relevantOffers : variant.offers;
      const allVerifiedLocal =
        pool.length > 0 && pool.every(o => o.warranty === 'local_official' && o.warrantyVerified === true);
      if (allVerifiedLocal) {
        variant.warranty = 'local_official';
        variant.warrantyVerified = true;
      } else {
        variant.warranty = 'unverified';
        variant.warrantyVerified = false;
      }
    }

    // Propagate real verified merchant product image(s) onto variant level (never overwriting existing valid image with null)
    const collectedImages = [];
    for (const o of variant.offers) {
      const primary = sanitizeImageUrl(o.imageUrl);
      if (primary && !collectedImages.includes(primary)) collectedImages.push(primary);
      if (Array.isArray(o.images)) {
        for (const extra of o.images) {
          const cleanExtra = sanitizeImageUrl(extra);
          if (cleanExtra && !collectedImages.includes(cleanExtra)) collectedImages.push(cleanExtra);
        }
      }
    }
    const existingPrimary = sanitizeImageUrl(variant.imageUrl);
    if (existingPrimary && !collectedImages.includes(existingPrimary)) {
      collectedImages.push(existingPrimary);
    }
    if (collectedImages.length > 0) {
      variant.imageUrl = collectedImages[0];
      if (collectedImages.length > 1) {
        variant.images = collectedImages.slice(0, 4);
      }
    }
  }

  const nextCatalog = Array.from(catalogMap.values()).filter(v => v.offers.length > 0);

  return {
    catalog: nextCatalog,
    pendingReview,
    report: stats
  };
}

/**
 * Parse CSV text (handles quoted fields, Arabic UTF-8, BOM, commas) into array of objects
 */
export function parseCsv(csvText) {
  const clean = String(csvText || '').replace(/^\uFEFF/, '').trim();
  if (!clean) return [];

  const lines = [];
  let currentRow = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
        if (ch === '\r') i++;
        currentRow.push(currentField.trim());
        if (currentRow.some(cell => cell !== '')) {
          lines.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }
  currentRow.push(currentField.trim());
  if (currentRow.some(cell => cell !== '')) {
    lines.push(currentRow);
  }

  if (lines.length < 2) return [];
  const headers = lines[0].map(h => h.trim());
  const records = [];

  for (let r = 1; r < lines.length; r++) {
    const row = lines[r];
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (!key) continue;
      obj[key] = row[c] !== undefined ? row[c] : '';
    }
    records.push(obj);
  }
  return records;
}

/**
 * Extract structured Product & Offer data from HTML containing JSON-LD (`@type: Product`),
 * while detecting CAPTCHA / login walls / access blocks safely.
 */
export function parseProductHtmlSample(htmlString, sourceMeta = {}) {
  const html = String(htmlString || '');

  // Check for CAPTCHA or anti-bot wall
  if (
    /captcha|cf-chl-bypass|cloudflare-challenge|verify you are human|يرجى التحقق أنك إنسان|تسجيل الدخول للمتابعة/i.test(
      html
    )
  ) {
    return {
      ok: false,
      blocked: true,
      reason: 'تم إيقاف الموصل: ظهر CAPTCHA أو جدار حماية أو طلب تسجيل دخول في صفحة المصدر',
      offers: []
    };
  }

  const offers = [];
  const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;

  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const items = Array.isArray(parsed) ? parsed : parsed['@graph'] ? parsed['@graph'] : [parsed];

      for (const node of items) {
        const type = Array.isArray(node['@type']) ? node['@type'][0] : node['@type'];
        if (type === 'Product') {
          const title = node.name;
          const gtin = node.gtin13 || node.gtin12 || node.gtin || null;
          const sku = node.sku || null;
          const brand = typeof node.brand === 'object' ? node.brand?.name : node.brand;
          const extractNodeImages = rawImg => {
            if (!rawImg) return [];
            const arr = Array.isArray(rawImg) ? rawImg : [rawImg];
            return arr
              .map(entry => {
                if (typeof entry === 'string') return sanitizeImageUrl(entry);
                if (entry && typeof entry === 'object') return sanitizeImageUrl(entry.url || entry.contentUrl || entry['@id']);
                return null;
              })
              .filter(Boolean);
          };
          const nodeImages = extractNodeImages(node.image);
          const rawOffers = Array.isArray(node.offers) ? node.offers : node.offers ? [node.offers] : [];

          // Visible page text (excluding scripts/styles) so negative Arabic/English phrases override positive JSON-LD InStock
          const visibleText = html
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ');
          const pageHasOutOfStock =
            /غير\s*متوفر|نفد\s*المخزون|نفذ\s*المخزون|نفذت\s*الكمية|نفدت\s*الكمية|غير\s*متاح\s*حالي[اً]?|انتهى\s*من\s*المخزون|\b(?:out\s*of\s*stock|sold\s*out|currently\s*unavailable|temporarily\s*out\s*of\s*stock)\b/i.test(
              visibleText
            );
          const pageHasPreorder =
            /حجز\s*مسبق|الطلب\s*المسبق|طلب\s*مسبق|\b(?:pre[-\s]?order|available\s+for\s+pre[-\s]?order)\b/i.test(
              `${title || ''} ${visibleText}`
            );
          const pageHasBackorder = /\b(?:back[-\s]?order|backordered)\b|انتظار\s*التوريد|طلب\s*مؤجل/i.test(
            `${title || ''} ${visibleText}`
          );

          for (const off of rawOffers) {
            const availStr = String(off.availability || '');
            const priceVal = off.price !== undefined && off.price !== null && off.price !== '' ? Number(off.price) : null;
            let availability = 'unknown';
            // Negative / non-in-stock signals ALWAYS override positive InStock substrings
            if (/OutOfStock|SoldOut|Discontinued/i.test(availStr) || pageHasOutOfStock) {
              availability = 'out_of_stock';
            } else if (/PreOrder|PreSale/i.test(availStr) || pageHasPreorder) {
              availability = 'preorder';
            } else if (/BackOrder/i.test(availStr) || pageHasBackorder) {
              availability = 'backorder';
            } else if (/InStock/i.test(availStr)) {
              availability = 'in_stock';
            } else {
              availability = 'unknown';
            }
            if ((priceVal === null || priceVal <= 0) && availability === 'out_of_stock') {
              availability = 'price_unavailable';
            }

            const sellerNameRaw =
              typeof off.seller === 'object' ? off.seller?.name : typeof off.seller === 'string' ? off.seller : null;
            const cleanSeller =
              sellerNameRaw &&
              normalizeText(sellerNameRaw) !== normalizeText(sourceMeta.retailer || '') &&
              normalizeText(sellerNameRaw) !== 'رنين'
                ? String(sellerNameRaw).trim()
                : null;

            offers.push({
              merchantId: sourceMeta.merchantId || 'unknown-merchant',
              retailer: sourceMeta.retailer || sourceMeta.merchantId || 'متجر إلكتروني',
              sellerName: cleanSeller || sourceMeta.sellerName || null,
              offerId: off.sku || sku || off.url || sourceMeta.url,
              sku: off.sku || sku,
              gtin,
              category: sourceMeta.category || 'phones',
              title,
              brand: brand || sourceMeta.brand || null,
              cashPrice: priceVal,
              currency: off.priceCurrency || 'EGP',
              availability,
              available: availability === 'in_stock',
              url: off.url || sourceMeta.url,
              imageUrl: nodeImages[0] || sanitizeImageUrl(sourceMeta.imageUrl) || null,
              ...(nodeImages.length > 1 ? { images: nodeImages.slice(0, 4) } : {}),
              region: sourceMeta.region || 'كل المحافظات',
              checkedAt: sourceMeta.checkedAt || new Date().toISOString(),
              sourceType: 'json_ld_parser'
            });
          }
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks and continue
    }
  }

  if (offers.length === 0) {
    return {
      ok: false,
      blocked: false,
      reason: 'لم يتم العثور على بيانات JSON-LD من نوع Product/Offer في الصفحة',
      offers: []
    };
  }

  return {
    ok: true,
    blocked: false,
    offers
  };
}

export function isStoreSearchUrl(urlStr) {
  if (!urlStr || typeof urlStr !== 'string') return false;
  return /\/s\?k=|\/search\/?\?(?:q|search|searchvalue)=|\/catalogsearch\/result\/?\?q=|\/catalog\/?\?q=|\/\?s=/i.test(
    urlStr
  );
}

export function isStoreSearchOffer(offer) {
  if (!offer || typeof offer !== 'object') return false;
  if (
    offer.sourceType === 'curated_comparison_feed' ||
    offer.sourceType === 'store_search_shortcut' ||
    offer.isSearchShortcut === true
  ) {
    return true;
  }
  return isStoreSearchUrl(offer.url);
}

export function isDirectVerifiedOffer(offer) {
  if (!offer || typeof offer !== 'object') return false;
  return !isStoreSearchOffer(offer);
}

export const AMAZON_EG_AFFILIATE_TAG = 'samotech-21';

export const AMAZON_EG_DISCLOSURE_AR =
  'إفصاح الشراكة: بصفتنا شريكاً في برنامج Amazon Associates، قد نحصل على عمولة من المشتريات المؤهلة عبر روابط Amazon Egypt دون أي تكلفة إضافية عليك، ولا يؤثر ذلك على حيادية المقارنة أو ترتيب الأسعار.';

export const AMAZON_EG_DISCLOSURE_EN = 'As an Amazon Associate I earn from qualifying purchases.';

/**
 * Returns true ONLY for amazon.eg or *.amazon.eg HTTP(S) URLs.
 * Never matches amazon.com, other Amazon locales, lookalike domains, or other Egyptian retailers.
 */
export function isAmazonEgyptUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    return host === 'amazon.eg' || host.endsWith('.amazon.eg');
  } catch {
    return false;
  }
}

/**
 * Safely adds/updates `tag=samotech-21` ONLY on amazon.eg / *.amazon.eg URLs
 * without duplicating `tag` parameters or injecting any hardcoded `linkId`.
 * Non-amazon.eg URLs are returned completely untouched.
 */
export function decorateAffiliateUrl(rawUrl, { amazonEgTag = AMAZON_EG_AFFILIATE_TAG } = {}) {
  if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
  const trimmed = rawUrl.trim();
  if (!trimmed) return rawUrl;
  try {
    const u = new URL(trimmed);
    if (!isAmazonEgyptUrl(u.href)) return rawUrl;
    const cleanTag = typeof amazonEgTag === 'string' ? amazonEgTag.trim() : '';
    if (!cleanTag) return u.toString();
    u.searchParams.delete('linkId');
    u.searchParams.set('tag', cleanTag);
    return u.toString();
  } catch {
    return rawUrl;
  }
}

const STORE_SEARCH_TEMPLATES = [
  { merchantId: 'amazon-egypt', retailer: 'Amazon Egypt', buildUrl: q => `https://www.amazon.eg/s?k=${q}` },
  { merchantId: 'noon-egypt', retailer: 'Noon Egypt', buildUrl: q => `https://www.noon.com/egypt-ar/search/?q=${q}` },
  { merchantId: 'jumia-egypt', retailer: 'Jumia Egypt', buildUrl: q => `https://www.jumia.com.eg/catalog/?q=${q}` },
  { merchantId: 'sharaf-dg-egypt', retailer: 'Sharaf DG Egypt', buildUrl: q => `https://egypt.sharafdg.com/?s=${q}&post_type=product` },
  { merchantId: '2b', retailer: '2B', buildUrl: q => `https://2b.com.eg/ar/catalogsearch/result/?q=${q}` },
  { merchantId: 'dubai-phone', retailer: 'Dubai Phone', buildUrl: q => `https://www.dubaiphone.net/?s=${q}` }
];

/**
 * Resolves a verified direct Amazon Egypt product URL (with tag=samotech-21) when the catalog
 * record provides an explicitly verified ASIN or direct amazon.eg/dp/ URL matching model + storage.
 * Returns null if unverified so callers safely fall back to a tagged Amazon Egypt search URL.
 */
export function resolveVerifiedAmazonEgyptProductUrl(product, { amazonEgTag = AMAZON_EG_AFFILIATE_TAG } = {}) {
  if (!product || typeof product !== 'object') return null;
  if (product.amazonMatchVerified === true && typeof product.amazonAsin === 'string') {
    const asin = product.amazonAsin.trim().toUpperCase();
    if (/^[A-Z0-9]{10}$/.test(asin)) {
      return decorateAffiliateUrl(`https://www.amazon.eg/dp/${asin}`, { amazonEgTag });
    }
  }
  if (product.amazonMatchVerified === true && typeof product.amazonDirectUrl === 'string') {
    const raw = product.amazonDirectUrl.trim();
    if (isAmazonEgyptUrl(raw) && /\/(?:dp|gp\/product)\/[A-Z0-9]{10}(?:[/?#]|$)/i.test(raw)) {
      return decorateAffiliateUrl(raw, { amazonEgTag });
    }
  }
  return null;
}

/**
 * Normalizes a PriceHub product title into a crisp Amazon Egypt search query:
 * converts Arabic RAM suffixes "(رام 12GB)" -> "12GB RAM", removes warranty suffix "— ضمان ...",
 * and strips trademark symbols so Amazon.eg returns higher-precision matches.
 */
export function buildCleanAmazonEgyptQuery(productOrName) {
  const raw =
    typeof productOrName === 'string'
      ? productOrName
      : String(productOrName?.name || `${productOrName?.brand || ''} ${productOrName?.model || ''}`).trim();
  if (!raw) return '';
  return raw
    .replace(/ — باقة مع سماعات وباور بنك$/, '')
    .replace(/\(رام\s*(\d+\s*GB)\)/gi, '$1 RAM')
    .replace(/\s*[—–-]\s*ضمان\s+[^|]+$/gi, '')
    .replace(/[®™]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildStoreSearchShortcuts(product) {
  const queryText = buildCleanAmazonEgyptQuery(product);
  if (!queryText) return [];
  const q = encodeURIComponent(queryText);
  const directAmazonUrl = resolveVerifiedAmazonEgyptProductUrl(product);
  const brandLower = String(product?.brand || '').toLowerCase();
  const templates = [...STORE_SEARCH_TEMPLATES];
  if (brandLower === 'samsung') {
    templates.push({
      merchantId: 'samsung-egypt',
      retailer: 'Samsung Egypt',
      buildUrl: enc => `https://www.samsung.com/eg/search/?searchvalue=${enc}`
    });
  } else if (brandLower === 'lg') {
    templates.push({
      merchantId: 'lg-egypt',
      retailer: 'LG Egypt',
      buildUrl: enc => `https://www.lg.com/eg_ar/search/?search=${enc}`
    });
  }
  return templates.map(t => {
    const useDirectAmazon = t.merchantId === 'amazon-egypt' && Boolean(directAmazonUrl);
    return {
      merchantId: t.merchantId,
      retailer: t.retailer,
      availability: 'price_unavailable',
      available: false,
      cashPrice: null,
      price: null,
      currency: 'EGP',
      url: useDirectAmazon ? directAmazonUrl : decorateAffiliateUrl(t.buildUrl(q)),
      sourceType: useDirectAmazon ? 'verified_amazon_product' : 'store_search_shortcut',
      isSearchShortcut: !useDirectAmazon
    };
  });
}

export function splitProductOffers(product) {
  const allOffers = Array.isArray(product?.offers) ? product.offers : [];
  const directOffers = [];
  const searchShortcuts = [];
  for (const off of allOffers) {
    if (isStoreSearchOffer(off)) {
      searchShortcuts.push(off);
    } else {
      directOffers.push(off);
    }
  }
  directOffers.sort((a, b) => {
    const aIn = a.availability === 'in_stock' && a.available !== false ? 0 : 1;
    const bIn = b.availability === 'in_stock' && b.available !== false ? 0 : 1;
    if (aIn !== bIn) return aIn - bIn;
    return (a.cashPrice ?? a.price ?? Number.MAX_SAFE_INTEGER) - (b.cashPrice ?? b.price ?? Number.MAX_SAFE_INTEGER);
  });
  const finalShortcuts = searchShortcuts.length > 0 ? searchShortcuts : buildStoreSearchShortcuts(product);
  return { directOffers, searchShortcuts: finalShortcuts };
}

export const MAX_VERIFIED_OFFER_AGE_HOURS = 48;

export function formatOfferAgeAr(ageHours) {
  if (typeof ageHours !== 'number' || !Number.isFinite(ageHours) || ageHours < 0) return '';
  if (ageHours < 1) return 'منذ أقل من ساعة';
  if (ageHours < 24) return `منذ ${Math.round(ageHours)} ساعة`;
  const days = Math.floor(ageHours / 24);
  if (days === 1) return 'منذ يوم واحد';
  if (days === 2) return 'منذ يومين';
  if (days <= 10) return `منذ ${days} أيام`;
  return `منذ ${days} يومًا`;
}

/**
 * Evaluate whether an offer is fresh, verified, and eligible to be presented as a current verified cash price.
 * Enforces MAX_VERIFIED_OFFER_AGE_HOURS (48h) dynamically by default so stale prices are never misrepresented as live.
 */
export function evaluateOfferFreshness(
  offer,
  { maxAgeHours = MAX_VERIFIED_OFFER_AGE_HOURS, enforceAgeLimit = true, referenceNowMs = null, nowMs = null } = {}
) {
  if (!offer || typeof offer !== 'object') {
    return { isFreshVerified: false, ageHours: null, reason: 'invalid_offer' };
  }
  if (isStoreSearchOffer(offer)) {
    return { isFreshVerified: false, ageHours: null, reason: 'search_shortcut' };
  }
  const price = offer.cashPrice ?? offer.price;
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    return { isFreshVerified: false, ageHours: null, reason: 'missing_cash_price' };
  }
  if (offer.isStale === true) {
    let staleAge = null;
    if (offer.checkedAt) {
      const checkedMs = Date.parse(offer.checkedAt);
      const effectiveNowMs = referenceNowMs !== null ? referenceNowMs : nowMs !== null ? nowMs : Date.now();
      if (Number.isFinite(checkedMs)) staleAge = (effectiveNowMs - checkedMs) / (1000 * 3600);
    }
    return { isFreshVerified: false, ageHours: staleAge, reason: offer.staleReason || 'marked_stale' };
  }
  const nonCurrentAvailabilities = new Set([
    'verification_failed',
    'price_unavailable',
    'pre_order',
    'preorder',
    'backorder',
    'out_of_stock',
    'unknown',
    'stale',
    'unavailable'
  ]);
  if (nonCurrentAvailabilities.has(offer.availability)) {
    return { isFreshVerified: false, ageHours: null, reason: offer.availability };
  }

  const stamp = Date.parse(offer.checkedAt);
  const clock = referenceNowMs ?? nowMs ?? Date.now();
  if (!Number.isFinite(stamp) || stamp > clock) {
    return {isFreshVerified:false,ageHours:null,reason:'invalid_timestamp'};
  }
  const effectiveMaxAge =
    enforceAgeLimit
      ? (typeof maxAgeHours === 'number' && maxAgeHours > 0 ? maxAgeHours : MAX_VERIFIED_OFFER_AGE_HOURS)
      : (typeof maxAgeHours === 'number' && maxAgeHours > 0 ? maxAgeHours : null);

  let ageHours = null;
  if (offer.checkedAt) {
    const checkedMs = Date.parse(offer.checkedAt);
    const effectiveNowMs = referenceNowMs !== null ? referenceNowMs : nowMs !== null ? nowMs : Date.now();
    if (Number.isFinite(checkedMs)) {
      ageHours = (effectiveNowMs - checkedMs) / (1000 * 3600);
      if (typeof effectiveMaxAge === 'number' && effectiveMaxAge > 0 && ageHours > effectiveMaxAge) {
        return {
          isFreshVerified: false,
          ageHours,
          reason: `expired_over_${effectiveMaxAge}h`
        };
      }
    }
  }

  return {
    isFreshVerified: true,
    ageHours,
    reason: null
  };
}

/**
 * Return the lowest current verified in-stock cash price.
 * Never returns stale, expired (>48h), unverified, search-shortcut, or out-of-stock offers.
 */
export function currentOffers(offers, options = {}) {
  return offers.filter(o => !o.ambiguous && o.available !== false && o.availability === 'in_stock' &&
    (!o.currency || o.currency === 'EGP') && /^https:\/\//i.test(o.url || '') &&
    evaluateOfferFreshness(o, options).isFreshVerified)
    .sort((a,b) => (a.cashPrice ?? a.price) - (b.cashPrice ?? b.price));
}
/**
 * True comparison showcase only: pins are editorial preferences, not guaranteed offers.
 * Exclude single-merchant, stale or unverified products; fall back to other eligible
 * products, never archived/single-store cards under a current-comparison heading.
 */
export function selectFeaturedComparisons(products, preferredKeys = [], { nowMs = Date.now(), limit = 8 } = {}) {
  const pinned = new Set(Array.isArray(preferredKeys) ? preferredKeys : []);
  return (products || []).map(product => {
    const merchants = new Set(currentOffers(product.offers || [], { nowMs })
      .map(offer => String(offer.merchantId || offer.retailer || '').trim().toLowerCase()).filter(Boolean));
    const key = product.variantKey || product.id;
    return { product, storeCount: merchants.size, pinned: pinned.has(key),
      score: merchants.size * 100 + (product.imageUrl ? 10 : 0),
      timestamp: getProductLatestTimestamp(product) };
  }).filter(row => row.storeCount >= 2)
    .sort((a,b) => Number(b.pinned)-Number(a.pinned) || b.score-a.score || b.timestamp-a.timestamp)
    .slice(0,limit).map(row => row.product);
}
/**
 * Latest dated, direct, non-ambiguous cash price observation. Archive only;
 * eligibility never changes offer freshness, stock state, rankings or the live agent feed.
 */
export function getHistoricalPriceObservation(product, nowMs = Date.now()) {
  return (product?.offers || []).filter(offer => {
    const price = offer.cashPrice ?? offer.price;
    const stamp = Date.parse(offer.checkedAt || '');
    return !offer.ambiguous && isDirectVerifiedOffer(offer) &&
      /^https:\/\//i.test(offer.url || '') &&
      (!offer.currency || offer.currency === 'EGP') &&
      Number.isFinite(price) && price > 0 && Number.isFinite(stamp) && stamp > 0 && stamp <= nowMs &&
      Boolean(String(offer.retailer || offer.merchantId || '').trim());
  }).sort((a,b) => Date.parse(b.checkedAt)-Date.parse(a.checkedAt))[0] || null;
}
export function hasSubstantiveHistoricalRecord(product, nowMs = Date.now()) {
  const brand = String(product?.brand || '').trim(), model = String(product?.model || '').trim();
  const generic = /^(?:generic|unknown|other|غير محدد|—)$/i;
  if (!brand || !model || generic.test(brand) || generic.test(model) ||
      !product?.name || !product?.category || !product?.pageId) return false;
  if (product.category === 'phones' && !product.storage) return false;
  return Boolean(getHistoricalPriceObservation(product, nowMs));
}
export function getLowestAvailableCashPrice(product, options = {}) {
  const freshInStock = currentOffers(splitProductOffers(product).directOffers, options);
  if (freshInStock.length > 0) {
    return Math.min(...freshInStock.map(o => o.cashPrice ?? o.price));
  }
  return null;
}

/**
 * Return the last known archived price when a product has only out-of-stock or stale direct offers,
 * so the UI can explicitly label it as an archived/unavailable reading rather than a current verified offer.
 */
export function getLastKnownArchivedPrice(product) {
  const { directOffers } = splitProductOffers(product);
  const validArchived = directOffers.filter(
    o => typeof (o.cashPrice ?? o.price) === 'number' && (o.cashPrice ?? o.price) > 0
  );
  if (validArchived.length === 0) return null;
  return Math.min(...validArchived.map(o => o.cashPrice ?? o.price));
}

export function getProductFilterCashPrice(product, { retailer = 'all', availability = 'all' } = {}) {
  const { directOffers } = splitProductOffers(product);
  const matching = directOffers.filter(o => {
    if (retailer !== 'all') {
      const mId = (o.merchantId || '').toLowerCase();
      const rName = (o.retailer || '').toLowerCase();
      const target = retailer.toLowerCase();
      if (mId !== target && rName !== target) return false;
    }
    if (availability === 'in_stock') {
      if (!(o.availability === 'in_stock' || o.available === true)) return false;
    } else if (availability === 'fresh_only') {
      if (!(o.availability === 'in_stock' || o.available === true)) return false;
      if (!evaluateOfferFreshness(o).isFreshVerified) return false;
    }
    const p = o.cashPrice ?? o.price;
    return typeof p === 'number' && Number.isFinite(p) && p > 0;
  });

  if (matching.length === 0) return null;
  const freshMatching = matching.filter(
    o => evaluateOfferFreshness(o).isFreshVerified && (o.availability === 'in_stock' || o.available === true)
  );
  const pool = freshMatching.length > 0 ? freshMatching : matching;
  return Math.min(...pool.map(o => o.cashPrice ?? o.price));
}

function parsePriceBound(raw) {
  if (raw === '' || raw === null || raw === undefined) return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

export function getProductLatestTimestamp(product) {
  const { directOffers } = splitProductOffers(product);
  const pool = directOffers.length > 0 ? directOffers : product?.offers || [];
  let maxTs = 0;
  for (const o of pool) {
    const t1 = o.checkedAt ? Date.parse(o.checkedAt) : 0;
    const t2 = o.firstSeenAt ? Date.parse(o.firstSeenAt) : 0;
    const best = Math.max(Number.isFinite(t1) ? t1 : 0, Number.isFinite(t2) ? t2 : 0);
    if (best > maxTs) maxTs = best;
  }
  return maxTs;
}

const SEARCH_ARABIC_SYNONYMS = {
  ايفون: ['iphone'],
  آيفون: ['iphone'],
  ابل: ['apple', 'iphone', 'ipad', 'macbook', 'airpods'],
  سامسونج: ['samsung', 'galaxy'],
  جالاكسي: ['galaxy', 'samsung'],
  جالكسي: ['galaxy', 'samsung'],
  جلاكسي: ['galaxy', 'samsung'],
  شاومي: ['xiaomi', 'redmi', 'poco'],
  ريدمي: ['redmi', 'xiaomi'],
  بوكو: ['poco', 'xiaomi'],
  اوبو: ['oppo'],
  ريلمي: ['realme'],
  هونر: ['honor'],
  فيفو: ['vivo'],
  انفينكس: ['infinix'],
  انفينيكس: ['infinix'],
  انفنيكس: ['infinix'],
  تكنو: ['tecno'],
  هواوي: ['huawei'],
  نوكيا: ['nokia'],
  موتورولا: ['motorola', 'moto'],
  ونبلس: ['oneplus'],
  اسوس: ['asus', 'vivobook', 'zenbook', 'tuf', 'rog'],
  لينوفو: ['lenovo', 'ideapad', 'thinkpad', 'loq', 'legion'],
  ديل: ['dell', 'inspiron', 'latitude', 'xps'],
  ايسر: ['acer', 'nitro', 'predator'],
  لابتوب: ['laptop', 'vivobook', 'zenbook', 'victus', 'ideapad', 'thinkpad', 'inspiron', 'macbook', 'loq', 'nitro', 'لابتوب'],
  لاب: ['laptop', 'لابتوب'],
  موبايل: ['phone', 'galaxy', 'iphone', 'redmi', 'oppo', 'realme', 'honor', 'vivo', 'infinix', 'tecno'],
  تليفون: ['phone', 'galaxy', 'iphone', 'redmi'],
  تكييف: ['تكييف', 'air conditioner', 'inverter', 'حصان'],
  غساله: ['غساله', 'washing machine', 'غسالة'],
  شاشه: ['شاشه', 'monitor', 'tv', '4k', 'oled', 'qled'],
  تلفزيون: ['tv', '4k', 'شاشه', 'تلفزيون'],
  سماعه: ['airpods', 'buds', 'earbuds', 'headphone', 'headset', 'سماعه'],
  ساعه: ['watch', 'smartwatch', 'ساعه'],
  تابلت: ['ipad', 'tab', 'tablet', 'تابلت'],
  حذاء: ['حذاء', 'shoe', 'shoes', 'sneaker', 'كوتشي', 'بوت', 'سنيكر']
};

export function normalizeArabicSearch(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

function expandSearchToken(token) {
  const norm = normalizeArabicSearch(token);
  const alts = new Set([norm]);
  if (SEARCH_ARABIC_SYNONYMS[norm]) {
    for (const s of SEARCH_ARABIC_SYNONYMS[norm]) alts.add(normalizeArabicSearch(s));
  }
  return [...alts];
}

export function filterCatalogProducts(catalog, filters = {}) {
  const {
    query: qRaw = '',
    keywords = null,
    category = 'all',
    electronicsSubType = 'all', // 'all' | 'laptop' | 'pc_parts'
    usagePreset = 'all',
    brand = 'all',
    storage = 'all',
    ram = 'all',
    minRamGb = '',
    minStorageGb = '',
    warrantyLocalOnly = false,
    retailer = 'all',
    availability = 'all',
    minPrice = '',
    maxPrice = '',
    sort = 'price_asc',
    skipSort = false
  } = filters;

  const q = normalizeArabicSearch(qRaw);
  const qTokens = q ? q.split(/\s+/).filter(Boolean).map(expandSearchToken) : [];
  const keywordList = Array.isArray(keywords)
    ? keywords.map(k => normalizeArabicSearch(k)).filter(Boolean)
    : [];
  const minBound = parsePriceBound(minPrice);
  const maxBound = parsePriceBound(maxPrice);
  const hasPriceFilter = minBound !== null || maxBound !== null;
  const brandLower = brand !== 'all' ? brand.toLowerCase() : '';
  const storageUpper = storage !== 'all' ? storage.toUpperCase() : '';
  const ramUpper = ram !== 'all' ? ram.toUpperCase() : '';
  const minRamNum = Number(minRamGb) > 0 ? Number(minRamGb) : 0;
  const minStorageNum = Number(minStorageGb) > 0 ? Number(minStorageGb) : 0;
  const retailerLower = retailer !== 'all' ? retailer.toLowerCase() : '';

  const resolvedFilterCat = category === 'all' ? 'all' : resolveCategoryId(category) || category;
  const filtered = (catalog || []).filter(product => {
    const pCat = product.category || 'phones';
    if (resolvedFilterCat !== 'all' && pCat !== resolvedFilterCat) return false;
    if (electronicsSubType === 'laptop') {
      if (classifyElectronicsSubType(product) !== 'laptop') return false;
    } else if (electronicsSubType === 'pc_parts') {
      const sub = classifyElectronicsSubType(product);
      if (sub !== 'monitor' && sub !== 'pc_component') return false;
    }
    if (brandLower && (product.brand || '').toLowerCase() !== brandLower) return false;
    if (storageUpper && (product.storage || '').toUpperCase() !== storageUpper) return false;
    if (ramUpper && (product.ram || '').toUpperCase() !== ramUpper) return false;
    if (minRamNum > 0 && parseGbValue(product.ram || '') < minRamNum) return false;
    if (minStorageNum > 0 && parseGbValue(product.storage || '') < minStorageNum) return false;
    if (warrantyLocalOnly && !isLikelyLocalOfficialWarranty(product)) return false;

    const offers = product.offers || [];
    let directOffers = null;
    if (retailerLower) {
      const hasRetailer = offers.some(
        o =>
          (o.merchantId || '').toLowerCase() === retailerLower ||
          (o.retailer || '').toLowerCase() === retailerLower
      );
      if (!hasRetailer) return false;
    }

    if (availability === 'in_stock') {
      directOffers = splitProductOffers(product).directOffers;
      const hasInStock = directOffers.some(o => o.availability === 'in_stock' || o.available === true);
      if (!hasInStock) return false;
    } else if (availability === 'fresh_only') {
      directOffers = splitProductOffers(product).directOffers;
      const hasFresh = currentOffers(directOffers).length > 0;
      if (!hasFresh) return false;
    }

    if (hasPriceFilter) {
      const effectivePrice = getProductFilterCashPrice(product, { retailer, availability });
      if (effectivePrice === null) return false;
      if (minBound !== null && effectivePrice < minBound) return false;
      if (maxBound !== null && effectivePrice > maxBound) return false;
    }

    if (qTokens.length > 0 || keywordList.length > 0) {
      const haystack = normalizeArabicSearch(
        [
          product.name,
          product.brand,
          product.model,
          product.category,
          product.storage,
          product.ram,
          product.gtin,
          ...offers.map(o => `${o.retailer || ''} ${o.title || ''}`)
        ]
          .filter(Boolean)
          .join(' ')
      );
      if (qTokens.length > 0 && !qTokens.every(alts => alts.some(alt => haystack.includes(alt)))) {
        return false;
      }
      if (keywordList.length > 0 && !keywordList.some(kw => haystack.includes(kw))) return false;
    }

    return true;
  });

  if (skipSort || filtered.length <= 1) return filtered;

  const needPerf = sort === 'performance_desc' || sort === 'value_desc';

  // Schwartzian transform: compute sort keys ONCE per item (O(N) instead of O(N log N))
  const keyed = filtered.map(p => {
    const price =
      sort === 'latest' || sort === 'offers_count'
        ? 0
        : (getLowestAvailableCashPrice(p) ?? Number.MAX_SAFE_INTEGER);
    const perfScore = needPerf
      ? (usagePreset && usagePreset !== 'all' ? scoreProductForUsage(p, usagePreset) : evaluateProductPerformance(p).score)
      : 0;
    const valueScore =
      sort === 'value_desc' && price > 0 && price < Number.MAX_SAFE_INTEGER
        ? perfScore / Math.log10(Math.max(price, 1000))
        : 0;
    return {
      p,
      directCount: splitProductOffers(p).directOffers.length,
      price,
      perfScore,
      valueScore,
      ts: sort === 'latest' ? getProductLatestTimestamp(p) : 0
    };
  });

  keyed.sort((a, b) => {
    if (sort === 'performance_desc') {
      const aHasPrice = a.price < Number.MAX_SAFE_INTEGER ? 1 : 0;
      const bHasPrice = b.price < Number.MAX_SAFE_INTEGER ? 1 : 0;
      if (bHasPrice !== aHasPrice) return bHasPrice - aHasPrice;
      if (b.perfScore !== a.perfScore) return b.perfScore - a.perfScore;
      return a.price - b.price;
    }
    if (sort === 'value_desc') {
      if (b.valueScore !== a.valueScore) return b.valueScore - a.valueScore;
      if (b.perfScore !== a.perfScore) return b.perfScore - a.perfScore;
      return a.price - b.price;
    }
    if (sort === 'latest') {
      const tsDiff = b.ts - a.ts;
      if (tsDiff !== 0) return tsDiff;
      return b.directCount - a.directCount;
    }
    if (sort === 'price_desc') {
      const pA = a.price === Number.MAX_SAFE_INTEGER ? -1 : a.price;
      const pB = b.price === Number.MAX_SAFE_INTEGER ? -1 : b.price;
      return pB - pA;
    }
    if (sort === 'offers_count') {
      if (b.directCount !== a.directCount) return b.directCount - a.directCount;
      return (b.p.offers?.length || 0) - (a.p.offers?.length || 0);
    }
    return a.price - b.price;
  });

  return keyed.map(x => x.p);
}

/**
 * P0 Security Gate — Server-Verified Role & Account Status Evaluator
 * Proves that modifying localStorage, changing a cached email, or forging a client profile
 * cannot grant privileged administrative or merchant access.
 */
export function evaluateServerVerifiedAccess(authUser, userProfile) {
  if (!authUser || typeof authUser !== 'object' || !authUser.uid) {
    return {
      isAdmin: false,
      isSuperAdmin: false,
      isMerchant: false,
      isReadOnlyOffline: false,
      reason: 'unauthenticated'
    };
  }

  if (authUser.emailVerified !== true) {
    return {
      isAdmin: false,
      isSuperAdmin: false,
      isMerchant: false,
      isReadOnlyOffline: false,
      reason: 'email_unverified'
    };
  }

  if (userProfile && userProfile.isReadOnlyOffline === true) {
    return {
      isAdmin: false,
      isSuperAdmin: false,
      isMerchant: false,
      isReadOnlyOffline: true,
      reason: 'offline_quota_readonly'
    };
  }

  // Reject any profile that was not explicitly verified from the Firestore server in the current runtime session
  // or whose UID does not match the authenticated Firebase Auth user UID.
  if (
    !userProfile ||
    typeof userProfile !== 'object' ||
    userProfile.serverVerified !== true ||
    userProfile.uid !== authUser.uid
  ) {
    return {
      isAdmin: false,
      isSuperAdmin: false,
      isMerchant: false,
      isReadOnlyOffline: false,
      reason: 'profile_not_server_verified'
    };
  }

  // Disabled / revoked accounts (including revoked Super Admin) are denied immediately.
  if (userProfile.status !== 'active') {
    return {
      isAdmin: false,
      isSuperAdmin: false,
      isMerchant: false,
      isReadOnlyOffline: false,
      reason: 'account_revoked_or_inactive'
    };
  }

  const role = userProfile.role;
  const isSuperAdmin = role === 'super_admin';
  const isAdmin = role === 'super_admin' || role === 'market_admin';
  const isMerchant = role === 'merchant';

  return {
    isAdmin,
    isSuperAdmin,
    isMerchant,
    isReadOnlyOffline: false,
    reason: isAdmin || isMerchant ? 'authorized_server_verified' : 'no_privileged_role'
  };
}

/**
 * P0 Firestore Error Classifier — Distinguishes quota exhaustion from authentication,
 * authorization (permission-denied), and configuration errors so the circuit breaker never conceals security or config bugs.
 */
export function classifyFirestoreError(error) {
  const code = String(error?.code || '').toLowerCase();
  const msg = String(error?.message || error || '');

  if (
    code === 'permission-denied' ||
    code === 'unauthenticated' ||
    code.startsWith('auth/') ||
    /Missing or insufficient permissions|permission-denied|PERMISSION_DENIED|unauthenticated/i.test(msg)
  ) {
    return {
      category: 'auth_or_permission',
      shouldTripQuotaBreaker: false,
      isRetryable: false
    };
  }

  if (
    code === 'invalid-argument' ||
    code === 'failed-precondition' ||
    code === 'not-found' ||
    /index|configuration|invalid-argument|failed-precondition/i.test(msg)
  ) {
    return {
      category: 'config_or_query',
      shouldTripQuotaBreaker: false,
      isRetryable: false
    };
  }

  if (
    code === 'resource-exhausted' ||
    /Quota limit exceeded|Quota exceeded|resource-exhausted/i.test(msg)
  ) {
    return {
      category: 'quota_exhausted',
      shouldTripQuotaBreaker: true,
      isRetryable: false
    };
  }

  return {
    category: 'network_or_unknown',
    shouldTripQuotaBreaker: false,
    isRetryable: true
  };
}

/**
 * P0 Firestore Billing Estimator — Computes estimated client document reads (including Firestore's 1-doc minimum per query)
 * and estimated security rule get()/exists() reads. Never labeled as actual Firebase-reported billing.
 */
export function estimateQueryBillableReads({
  operation = 'list',
  docsReturned = 0,
  isAdminRuleProtected = false
} = {}) {
  const cleanDocs = Math.max(0, Number(docsReturned) || 0);
  // Firestore charges a minimum of 1 document read per executed query even if 0 documents match.
  const estimatedClientDocumentReads = operation === 'get' ? 1 : Math.max(1, cleanDocs);
  // In firestore.rules, isActiveAdmin() evaluates /users/{uid} and /admins/{uid} (up to 2 rule document reads when not cached in rules context).
  const estimatedRuleLookupReads = isAdminRuleProtected ? 2 : 0;
  return {
    docsReturned: cleanDocs,
    estimatedClientDocumentReads,
    estimatedRuleLookupReads,
    estimatedTotalBillableReads: estimatedClientDocumentReads + estimatedRuleLookupReads
  };
}

/**
 * Safely builds a live Amazon Egypt search URL tagged with `tag=samotech-21` (never linkId).
 * Never caches, scrapes, or fabricates Amazon.eg prices.
 */
export function buildAmazonEgyptSearchUrl(queryText, { amazonEgTag = AMAZON_EG_AFFILIATE_TAG } = {}) {
  const cleanQuery = String(queryText || '').trim();
  const baseUrl = cleanQuery
    ? `https://www.amazon.eg/s?k=${encodeURIComponent(cleanQuery)}`
    : 'https://www.amazon.eg/';
  return decorateAffiliateUrl(baseUrl, { amazonEgTag });
}

/**
 * Quick Budget & Use-Case Presets for Egyptian shoppers on `/`.
 * Each preset filters the reference catalog cleanly AND provides a compliant live Amazon.eg search link.
 */
export const QUICK_BUDGET_PRESETS = [
  // --- 1. Phones ---
  {
    id: 'phones-under-7k',
    slug: 'phones-under-7000',
    labelAr: 'موبايلات تحت 7,000 ج.م',
    shortDescAr: 'أرخص الهواتف العملية للاستخدام اليومي بضمان محلي',
    category: 'phones',
    minPrice: '',
    maxPrice: '7000',
    keywords: null,
    amazonQuery: 'موبايل اقتصادي ضمان محلي'
  },
  {
    id: 'phones-under-10k',
    slug: 'phones-under-10000',
    labelAr: 'موبايلات تحت 10,000 ج.م',
    shortDescAr: 'فئة اقتصادية وعملية بذاكرة 128-256 جيجا وضمان محلي',
    category: 'phones',
    minPrice: '',
    maxPrice: '10000',
    keywords: null,
    amazonQuery: 'موبايل اندرويد 128GB اصلي'
  },
  {
    id: 'phones-under-15k',
    slug: 'phones-under-15000',
    labelAr: 'موبايلات تحت 15,000 ج.م',
    shortDescAr: 'أقوى قيمة مقابل السعر في الفئة المتوسطة الاقتصادية',
    category: 'phones',
    minPrice: '',
    maxPrice: '15000',
    keywords: null,
    amazonQuery: 'موبايل 256GB 8GB RAM'
  },
  {
    id: 'phones-under-20k',
    slug: 'phones-under-20000',
    labelAr: 'موبايلات تحت 20,000 ج.م',
    shortDescAr: 'أفضل توازن للأداء وشبكات 5G والكاميرا في الفئة المتوسطة',
    category: 'phones',
    minPrice: '',
    maxPrice: '20000',
    keywords: null,
    amazonQuery: 'موبايل 5G 256GB'
  },
  {
    id: 'phones-under-30k',
    slug: 'phones-under-30000',
    labelAr: 'موبايلات تحت 30,000 ج.م',
    shortDescAr: 'الفئة فوق المتوسطة بمعالجات قوية وشاشات AMOLED',
    category: 'phones',
    minPrice: '15000',
    maxPrice: '30000',
    keywords: null,
    amazonQuery: 'موبايل 5G AMOLED 12GB RAM'
  },
  {
    id: 'phones-flagship',
    slug: 'flagship-phones',
    labelAr: 'موبايلات فئة رائدة (+35,000 ج.م)',
    shortDescAr: 'آيفون وسامسونج ألترا والهواتف الرائدة (+35,000 ج.م)',
    category: 'phones',
    minPrice: '35000',
    maxPrice: '',
    keywords: null,
    amazonQuery: 'iPhone Samsung Galaxy Ultra'
  },

  // --- 2. Laptops, PC Components & Monitors ---
  {
    id: 'electronics-under-15k',
    slug: 'electronics-under-15000',
    labelAr: 'قطع كمبيوتر وشاشات تحت 15,000 ج.م',
    shortDescAr: 'شاشات، SSD، رامات وإكسسوارات كمبيوتر اقتصادية في مصر',
    category: 'electronics',
    minPrice: '',
    maxPrice: '15000',
    keywords: null,
    amazonQuery: 'شاشة كمبيوتر SSD RAM'
  },
  {
    id: 'electronics-15k-35k',
    slug: 'laptops-under-35000',
    labelAr: 'لابتوب وشاشات 15,000 – 35,000 ج.م',
    shortDescAr: 'أفضل لابتوبات الدراسة والعمل المكتبي والشاشات المتوسطة',
    category: 'electronics',
    minPrice: '15000',
    maxPrice: '35000',
    keywords: null,
    amazonQuery: 'لابتوب دراسة 16GB RAM SSD'
  },
  {
    id: 'electronics-35k-65k',
    slug: 'laptops-35000-65000',
    labelAr: 'لابتوب برمجة وجيمنج 35,000 – 65,000 ج.م',
    shortDescAr: 'أجهزة بكروت شاشة مخصصة ومعالجات Core وRyzen للبرمجة والألعاب',
    category: 'electronics',
    minPrice: '35000',
    maxPrice: '65000',
    keywords: null,
    amazonQuery: 'لابتوب جيمنج RTX 16GB RAM'
  },
  {
    id: 'electronics-above-65k',
    slug: 'workstation-gaming-laptops',
    labelAr: 'أجهزة احترافية (+65,000 ج.م)',
    shortDescAr: 'لابتوبات الفئة العليا والوركستيشن وكروت الشاشة الاحترافية',
    category: 'electronics',
    minPrice: '65000',
    maxPrice: '',
    keywords: null,
    amazonQuery: 'لابتوب احترافي RTX 4070 MacBook'
  },
  {
    id: 'laptops-study-dev',
    slug: 'laptops-egypt',
    labelAr: 'لابتوب دراسة وبرمجة وألعاب',
    shortDescAr: 'أجهزة SSD ورام 8-32 جيجا للدراسة والعمل والجيمنج',
    category: 'electronics',
    minPrice: '',
    maxPrice: '',
    keywords: ['laptop', 'لابتوب', 'vivobook', 'zenbook', 'rog strix', 'tuf gaming', 'loq', 'omnibook', 'victus', 'ideapad', 'thinkpad'],
    amazonQuery: 'لابتوب 16GB RAM SSD'
  },

  // --- 3. Tablets, Smartwatches & Audio ---
  {
    id: 'wearables-under-5k',
    slug: 'wearables-under-5000',
    labelAr: 'سماعات وساعات تحت 5,000 ج.م',
    shortDescAr: 'سماعات بلوتوث وساعات ذكية عملية بأسعار اقتصادية',
    category: 'tablets-wearables',
    minPrice: '',
    maxPrice: '5000',
    keywords: null,
    amazonQuery: 'سماعات بلوتوث ساعة ذكية اصلية'
  },
  {
    id: 'tablets-5k-15k',
    slug: 'tablets-wearables-5000-15000',
    labelAr: 'تابلت وسماعات ANC (5,000 – 15,000 ج.م)',
    shortDescAr: 'AirPods وسماعات عزل الضوضاء وتابلت للدراسة والقراءة',
    category: 'tablets-wearables',
    minPrice: '5000',
    maxPrice: '15000',
    keywords: null,
    amazonQuery: 'AirPods تابلت سامسونج لينوفو'
  },
  {
    id: 'tablets-above-15k',
    slug: 'premium-tablets-wearables',
    labelAr: 'آيباد وتابلت فئة عليا (+15,000 ج.م)',
    shortDescAr: 'أجهزة iPad وGalaxy Tab وساعات ذكية رائدة بأعلى المواصفات',
    category: 'tablets-wearables',
    minPrice: '15000',
    maxPrice: '',
    keywords: null,
    amazonQuery: 'iPad Apple Watch Galaxy Tab'
  },
  {
    id: 'tablets-wearables-hub',
    slug: 'tablets-wearables',
    labelAr: 'كل التابلت والساعات والسماعات',
    shortDescAr: 'AirPods وسماعات ANC وساعات ذكية وتابلت أصلي',
    category: 'tablets-wearables',
    minPrice: '',
    maxPrice: '',
    keywords: null,
    amazonQuery: 'سماعات بلوتوث ANC ساعة ذكية تابلت'
  },

  // --- 4. TVs, ACs & Large Appliances ---
  {
    id: 'appliances-under-25k',
    slug: 'appliances-under-25000',
    labelAr: 'شاشات وأجهزة تحت 25,000 ج.م',
    shortDescAr: 'شاشات سمارت وغسالات وأجهزة منزلية اقتصادية بضمان الوكيل',
    category: 'appliances',
    minPrice: '',
    maxPrice: '25000',
    keywords: null,
    amazonQuery: 'شاشة سمارت 4K غسالة اوتوماتيك'
  },
  {
    id: 'appliances-25k-40k',
    slug: 'appliances-25000-40000',
    labelAr: 'تكييفات وأجهزة 25,000 – 40,000 ج.م',
    shortDescAr: 'تكييفات إنفرتر وشاشات كبيرة وثلاجات للفئة المتوسطة',
    category: 'appliances',
    minPrice: '25000',
    maxPrice: '40000',
    keywords: null,
    amazonQuery: 'تكييف انفرتر شاشة 55 بوصة ثلاجة'
  },
  {
    id: 'appliances-above-40k',
    slug: 'appliances-above-40000',
    labelAr: 'أجهزة كبيرة فئة عليا (+40,000 ج.م)',
    shortDescAr: 'تكييفات قدرات عالية وثلاجات كبيرة وشاشات QLED/OLED',
    category: 'appliances',
    minPrice: '40000',
    maxPrice: '',
    keywords: null,
    amazonQuery: 'تكييف 2.25 حصان انفرتر ثلاجة كبيرة'
  },
  {
    id: 'home-appliances',
    slug: 'tvs-and-appliances',
    labelAr: 'كل الشاشات والتكييفات والأجهزة',
    shortDescAr: 'شاشات 4K وثلاجات وغسالات وتكييفات بضمان الوكيل',
    category: 'appliances',
    minPrice: '',
    maxPrice: '',
    keywords: null,
    amazonQuery: 'تكييف انفرتر شاشة سمارت 4K غسالة'
  },

  // --- 5. Gaming Consoles & Accessories ---
  {
    id: 'gaming-under-2k',
    slug: 'gaming-accessories-under-2000',
    labelAr: 'إكسسوارات جيمنج تحت 2,000 ج.م',
    shortDescAr: 'سماعات وكيبورد وماوس وإكسسوارات ألعاب اقتصادية',
    category: 'gaming',
    minPrice: '',
    maxPrice: '2000',
    keywords: null,
    amazonQuery: 'سماعة جيمنج ماوس جيمنج كيبورد'
  },
  {
    id: 'gaming-2k-10k',
    slug: 'gaming-gear-2000-10000',
    labelAr: 'أذرع ومعدات 2,000 – 10,000 ج.م',
    shortDescAr: 'أذرع DualSense وXbox ومعدات جيمنج أصلية',
    category: 'gaming',
    minPrice: '2000',
    maxPrice: '10000',
    keywords: null,
    amazonQuery: 'DualSense Xbox Controller سماعة جيمنج'
  },
  {
    id: 'gaming-above-10k',
    slug: 'gaming-consoles-above-10000',
    labelAr: 'أجهزة كونسول (+10,000 ج.م)',
    shortDescAr: 'أجهزة PlayStation 5 وXbox Series ومنصات الألعاب الكاملة',
    category: 'gaming',
    minPrice: '10000',
    maxPrice: '',
    keywords: null,
    amazonQuery: 'PlayStation 5 PS5 Xbox Series'
  },
  {
    id: 'gaming-consoles',
    slug: 'gaming-consoles',
    labelAr: 'كل أجهزة الألعاب والملحقات',
    shortDescAr: 'PS5 و Xbox Series وأذرع التحكم وإكسسوارات الجيمنج',
    category: 'gaming',
    minPrice: '',
    maxPrice: '',
    keywords: null,
    amazonQuery: 'PlayStation 5 PS5 DualSense Xbox'
  },

  // --- 6. Small Kitchen & Personal Care ---
  {
    id: 'small-appliances-under-2k',
    slug: 'small-appliances-under-2000',
    labelAr: 'مطبخ وعناية تحت 2,000 ج.م',
    shortDescAr: 'خلاطات، غلايات، مكاوي وماكينات عناية شخصية اقتصادية',
    category: 'small-appliances',
    minPrice: '',
    maxPrice: '2000',
    keywords: null,
    amazonQuery: 'خلاط غلاية مكواة ماكينة حلاقة'
  },
  {
    id: 'small-appliances-2k-5k',
    slug: 'small-appliances-2000-5000',
    labelAr: 'أجهزة مطبخ 2,000 – 5,000 ج.م',
    shortDescAr: 'قلايات هوائية، محضرات طعام ومكانس عملية للفئة المتوسطة',
    category: 'small-appliances',
    minPrice: '2000',
    maxPrice: '5000',
    keywords: null,
    amazonQuery: 'قلاية هوائية محضر طعام مكنسة كهربائية'
  },
  {
    id: 'small-appliances-above-5k',
    slug: 'small-appliances-above-5000',
    labelAr: 'قلايات وماكينات قهوة (+5,000 ج.م)',
    shortDescAr: 'ماكينات إسبريسو وقلايات هوائية كبيرة وأجهزة عناية احترافية',
    category: 'small-appliances',
    minPrice: '5000',
    maxPrice: '',
    keywords: null,
    amazonQuery: 'ماكينة قهوة اسبريسو قلاية هوائية كبيرة'
  },
  {
    id: 'small-kitchen-care',
    slug: 'small-appliances',
    labelAr: 'كل أجهزة المطبخ والعناية',
    shortDescAr: 'قلايات هوائية وماكينات قهوة وخلاطات وماكينات حلاقة',
    category: 'small-appliances',
    minPrice: '',
    maxPrice: '',
    keywords: null,
    amazonQuery: 'قلاية هوائية ماكينة قهوة خلاط'
  },

  // --- 7. Fashion, Apparel & Footwear ---
  {
    id: 'fashion-under-500',
    slug: 'fashion-under-500',
    labelAr: 'ملابس يومية تحت 500 ج.م',
    shortDescAr: 'تيشيرتات وقطع أساسية اقتصادية من المتاجر الرسمية في مصر',
    category: 'fashion',
    minPrice: '',
    maxPrice: '500',
    keywords: null,
    amazonQuery: 'تيشيرت قطن ملابس كاجوال'
  },
  {
    id: 'fashion-under-1k',
    slug: 'fashion-under-1000',
    labelAr: 'ملابس وأزياء تحت 1,000 ج.م',
    shortDescAr: 'تيشيرتات وقمصان وجينز وقطع يومية من أشهر المتاجر المصرية',
    category: 'fashion',
    minPrice: '',
    maxPrice: '1000',
    keywords: null,
    amazonQuery: 'ملابس كاجوال قطن مصر'
  },
  {
    id: 'fashion-1k-2k',
    slug: 'fashion-1000-2000',
    labelAr: 'أزياء وأحذية 1,000 – 2,000 ج.م',
    shortDescAr: 'جينز وجواكت وأحذية كاجوال ورياضية بأسعار المتاجر الرسمية',
    category: 'fashion',
    minPrice: '1000',
    maxPrice: '2000',
    keywords: null,
    amazonQuery: 'جينز جاكيت حذاء كاجوال'
  },
  {
    id: 'fashion-above-2k',
    slug: 'fashion-above-2000',
    labelAr: 'أحذية وقطع ماركات (+2,000 ج.م)',
    shortDescAr: 'أحذية رياضية وسنيكرز أصلية وقطع مميزة من العلامات الكبرى',
    category: 'fashion',
    minPrice: '2000',
    maxPrice: '',
    keywords: null,
    amazonQuery: 'حذاء رياضي اصلي سنيكرز ماركة'
  },
  {
    id: 'fashion-sneakers',
    slug: 'sneakers-shoes-egypt',
    labelAr: 'أحذية رياضية وسنيكرز أصلية',
    shortDescAr: 'Adidas و Nike و Reebok و CAT و DejaVu بأسعار المتاجر الرسمية',
    category: 'fashion',
    minPrice: '',
    maxPrice: '',
    keywords: ['shoe', 'sneaker', 'boot', 'حذاء', 'كوتشي', 'سنيكرز', 'صندل', 'adidas', 'nike', 'reebok', 'dejavu'],
    amazonQuery: 'حذاء رياضي سنيكرز اصلي'
  }
];

export const STORAGE_ENABLED_CATEGORIES = new Set(['phones', 'electronics', 'tablets-wearables', 'gaming']);
export const RAM_ENABLED_CATEGORIES = new Set(['phones', 'electronics', 'tablets-wearables']);

export const CATEGORY_PRICE_RANGES = {
  all: [
    { key: '0-2000', labelAr: 'أقل من 2,000 ج.م', minPrice: '0', maxPrice: '2000' },
    { key: '2000-10000', labelAr: '2,000 – 10,000 ج.م', minPrice: '2000', maxPrice: '10000' },
    { key: '10000-25000', labelAr: '10,000 – 25,000 ج.م', minPrice: '10000', maxPrice: '25000' },
    { key: '25000-50000', labelAr: '25,000 – 50,000 ج.م', minPrice: '25000', maxPrice: '50000' },
    { key: '50000-', labelAr: 'أكثر من 50,000 ج.م', minPrice: '50000', maxPrice: '' }
  ],
  phones: [
    { key: '0-7000', labelAr: 'أقل من 7,000 ج.م', minPrice: '0', maxPrice: '7000' },
    { key: '7000-15000', labelAr: '7,000 – 15,000 ج.م', minPrice: '7000', maxPrice: '15000' },
    { key: '15000-30000', labelAr: '15,000 – 30,000 ج.م', minPrice: '15000', maxPrice: '30000' },
    { key: '30000-60000', labelAr: '30,000 – 60,000 ج.م', minPrice: '30000', maxPrice: '60000' },
    { key: '60000-', labelAr: 'أكثر من 60,000 ج.م', minPrice: '60000', maxPrice: '' }
  ],
  electronics: [
    { key: '0-15000', labelAr: 'أقل من 15,000 ج.م', minPrice: '0', maxPrice: '15000' },
    { key: '15000-35000', labelAr: '15,000 – 35,000 ج.م', minPrice: '15000', maxPrice: '35000' },
    { key: '35000-65000', labelAr: '35,000 – 65,000 ج.م', minPrice: '35000', maxPrice: '65000' },
    { key: '65000-', labelAr: 'أكثر من 65,000 ج.م', minPrice: '65000', maxPrice: '' }
  ],
  'tablets-wearables': [
    { key: '0-5000', labelAr: 'أقل من 5,000 ج.م', minPrice: '0', maxPrice: '5000' },
    { key: '5000-15000', labelAr: '5,000 – 15,000 ج.م', minPrice: '5000', maxPrice: '15000' },
    { key: '15000-35000', labelAr: '15,000 – 35,000 ج.م', minPrice: '15000', maxPrice: '35000' },
    { key: '35000-', labelAr: 'أكثر من 35,000 ج.م', minPrice: '35000', maxPrice: '' }
  ],
  appliances: [
    { key: '0-25000', labelAr: 'أقل من 25,000 ج.م', minPrice: '0', maxPrice: '25000' },
    { key: '25000-40000', labelAr: '25,000 – 40,000 ج.م', minPrice: '25000', maxPrice: '40000' },
    { key: '40000-', labelAr: 'أكثر من 40,000 ج.م', minPrice: '40000', maxPrice: '' }
  ],
  gaming: [
    { key: '0-2000', labelAr: 'أقل من 2,000 ج.م', minPrice: '0', maxPrice: '2000' },
    { key: '2000-10000', labelAr: '2,000 – 10,000 ج.م', minPrice: '2000', maxPrice: '10000' },
    { key: '10000-', labelAr: 'أكثر من 10,000 ج.م', minPrice: '10000', maxPrice: '' }
  ],
  'small-appliances': [
    { key: '0-2000', labelAr: 'أقل من 2,000 ج.م', minPrice: '0', maxPrice: '2000' },
    { key: '2000-5000', labelAr: '2,000 – 5,000 ج.م', minPrice: '2000', maxPrice: '5000' },
    { key: '5000-10000', labelAr: '5,000 – 10,000 ج.م', minPrice: '5000', maxPrice: '10000' },
    { key: '10000-', labelAr: 'أكثر من 10,000 ج.م', minPrice: '10000', maxPrice: '' }
  ],
  fashion: [
    { key: '0-500', labelAr: 'أقل من 500 ج.م', minPrice: '0', maxPrice: '500' },
    { key: '500-1000', labelAr: '500 – 1,000 ج.م', minPrice: '500', maxPrice: '1000' },
    { key: '1000-2000', labelAr: '1,000 – 2,000 ج.م', minPrice: '1000', maxPrice: '2000' },
    { key: '2000-', labelAr: 'أكثر من 2,000 ج.م', minPrice: '2000', maxPrice: '' }
  ]
};

function parseCapacityRankGb(value) {
  const m = String(value || '').trim().match(/^(\d+(?:\.\d+)?)\s*(GB|TB)$/i);
  if (!m) return Number.MAX_SAFE_INTEGER;
  return Number(m[1]) * (m[2].toUpperCase() === 'TB' ? 1024 : 1);
}

/**
 * Returns only the Quick Budget Presets tailored to a single main category,
 * annotated with live matching product counts from `catalog`.
 */
export function getBudgetPresetsForCategory(categoryId, catalog = [], { includeEmpty = false } = {}) {
  const resolved = resolveCategoryId(categoryId);
  const targetCat = resolved && resolved !== 'all' ? resolved : 'phones';
  const list = QUICK_BUDGET_PRESETS.filter(p => p.category === targetCat);
  const items = Array.isArray(catalog) ? catalog : [];

  const annotated = list.map(preset => {
    const matchCount =
      items.length > 0
        ? filterCatalogProducts(items, {
            category: preset.category || 'all',
            keywords: preset.keywords || null,
            minPrice: preset.minPrice || '',
            maxPrice: preset.maxPrice || ''
          }).length
        : null;
    return { ...preset, matchCount };
  });

  if (includeEmpty || items.length === 0) return annotated;
  const nonEmpty = annotated.filter(p => p.matchCount > 0);
  return nonEmpty.length > 0 ? nonEmpty : annotated;
}

/**
 * Computes selection-driven, cross-faceted filter options & visibility rules.
 * - Hides irrelevant controls (e.g., storage & RAM are hidden for fashion/appliances/small-appliances).
 * - Narrows Brand, Storage, RAM, Retailer, and Price Range options strictly to what matches the user's other active selections.
 * - Sanitizes stale filter values when switching category/budget so users never land on accidental empty results.
 */
export function getContextualFilterConfig(catalog = [], filters = {}) {
  const items = Array.isArray(catalog) ? catalog : [];
  const baseFilters = {
    query: filters.query || '',
    keywords: Array.isArray(filters.keywords) ? filters.keywords : null,
    category: filters.category || 'all',
    brand: filters.brand || 'all',
    storage: filters.storage || 'all',
    ram: filters.ram || 'all',
    retailer: filters.retailer || 'all',
    availability: filters.availability || 'all',
    minPrice: filters.minPrice ?? '',
    maxPrice: filters.maxPrice ?? '',
    pricePreset: filters.pricePreset || 'all',
    sort: filters.sort || 'price_asc'
  };

  const resolvedCat = baseFilters.category === 'all' ? 'all' : resolveCategoryId(baseFilters.category) || baseFilters.category;
  const storageAllowedForCat = resolvedCat === 'all' || STORAGE_ENABLED_CATEGORIES.has(resolvedCat);
  const ramAllowedForCat = resolvedCat === 'all' || RAM_ENABLED_CATEGORIES.has(resolvedCat);

  const sanitizedFilters = { ...baseFilters };
  if (!storageAllowedForCat) sanitizedFilters.storage = 'all';
  if (!ramAllowedForCat) sanitizedFilters.ram = 'all';

  // First pass: check whether currently selected brand/storage/ram/retailer are valid in the current category/search/price scope
  const catSearchPriceScope = filterCatalogProducts(items, {
    query: sanitizedFilters.query,
    keywords: sanitizedFilters.keywords,
    category: sanitizedFilters.category,
    availability: sanitizedFilters.availability,
    minPrice: sanitizedFilters.minPrice,
    maxPrice: sanitizedFilters.maxPrice,
    skipSort: true
  });

  // Helper to collect distinct counts for a facet across items matching all OTHER active filters
  const getScopeExcluding = excludedKey => {
    const otherFacetActive =
      (excludedKey !== 'brand' && sanitizedFilters.brand !== 'all') ||
      (excludedKey !== 'storage' && sanitizedFilters.storage !== 'all') ||
      (excludedKey !== 'ram' && sanitizedFilters.ram !== 'all') ||
      (excludedKey !== 'retailer' && sanitizedFilters.retailer !== 'all') ||
      excludedKey === 'price';
    if (!otherFacetActive) return catSearchPriceScope;
    return filterCatalogProducts(items, {
      ...sanitizedFilters,
      [excludedKey]: excludedKey === 'price' ? undefined : 'all',
      ...(excludedKey === 'price' ? { minPrice: '', maxPrice: '' } : {}),
      skipSort: true
    });
  };

  if (sanitizedFilters.brand !== 'all') {
    const validBrand = catSearchPriceScope.some(
      p => (p.brand || '').toLowerCase() === sanitizedFilters.brand.toLowerCase()
    );
    if (!validBrand) sanitizedFilters.brand = 'all';
  }
  if (sanitizedFilters.storage !== 'all') {
    const validStorage = catSearchPriceScope.some(
      p => (p.storage || '').toUpperCase() === sanitizedFilters.storage.toUpperCase()
    );
    if (!validStorage) sanitizedFilters.storage = 'all';
  }
  if (sanitizedFilters.ram !== 'all') {
    const validRam = catSearchPriceScope.some(
      p => (p.ram || '').toUpperCase() === sanitizedFilters.ram.toUpperCase()
    );
    if (!validRam) sanitizedFilters.ram = 'all';
  }
  if (sanitizedFilters.retailer !== 'all') {
    const validRetailer = catSearchPriceScope.some(p =>
      (p.offers || []).some(
        o =>
          (o.retailer || '').toLowerCase() === sanitizedFilters.retailer.toLowerCase() ||
          (o.merchantId || '').toLowerCase() === sanitizedFilters.retailer.toLowerCase()
      )
    );
    if (!validRetailer) sanitizedFilters.retailer = 'all';
  }

  // Brand facet (cross-filtered by category, budget/price, storage, ram, retailer, availability, query)
  const brandCounts = new Map();
  for (const p of getScopeExcluding('brand')) {
    if (!p.brand || p.brand === 'غير محدد') continue;
    brandCounts.set(p.brand, (brandCounts.get(p.brand) || 0) + 1);
  }
  const brands = [...brandCounts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'en', { sensitivity: 'base' }));

  // Storage facet (only when category supports storage AND matching products have canonical storage)
  const storageCounts = new Map();
  if (storageAllowedForCat) {
    for (const p of getScopeExcluding('storage')) {
      const s = p.storage ? String(p.storage).toUpperCase() : '';
      if (!s || !CANONICAL_STORAGE_TIERS.has(s)) continue;
      storageCounts.set(s, (storageCounts.get(s) || 0) + 1);
    }
  }
  const storages = [...storageCounts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => parseCapacityRankGb(a.value) - parseCapacityRankGb(b.value));

  // RAM facet (only when category supports RAM AND matching products have canonical RAM)
  const ramCounts = new Map();
  if (ramAllowedForCat) {
    for (const p of getScopeExcluding('ram')) {
      const r = p.ram ? String(p.ram).toUpperCase() : '';
      if (!r || !CANONICAL_RAM_TIERS.has(r)) continue;
      ramCounts.set(r, (ramCounts.get(r) || 0) + 1);
    }
  }
  const rams = [...ramCounts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => parseCapacityRankGb(a.value) - parseCapacityRankGb(b.value));

  // Retailer facet (only retailers carrying products matching other active selections)
  const retailerCounts = new Map();
  for (const p of getScopeExcluding('retailer')) {
    const directStoreNames = new Set(
      splitProductOffers(p)
        .directOffers.map(o => o.retailer)
        .filter(Boolean)
    );
    for (const storeName of directStoreNames) {
      retailerCounts.set(storeName, (retailerCounts.get(storeName) || 0) + 1);
    }
  }
  const retailers = [...retailerCounts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'en', { sensitivity: 'base' }));

  // Price bounds & contextual price-range presets (computed excluding current min/max price)
  const priceScope = getScopeExcluding('price');
  const scopePrices = priceScope
    .map(p =>
      getProductFilterCashPrice(p, {
        retailer: sanitizedFilters.retailer,
        availability: sanitizedFilters.availability
      })
    )
    .filter(v => typeof v === 'number' && Number.isFinite(v) && v > 0);
  const minBoundVal = scopePrices.length > 0 ? Math.min(...scopePrices) : null;
  const maxBoundVal = scopePrices.length > 0 ? Math.max(...scopePrices) : null;
  const priceStep = maxBoundVal !== null && maxBoundVal <= 10000 ? 100 : 500;

  const rawPricePresets = CATEGORY_PRICE_RANGES[resolvedCat] || CATEGORY_PRICE_RANGES.all;
  const pricePresets = rawPricePresets
    .map(range => {
      const rMin = parsePriceBound(range.minPrice);
      const rMax = parsePriceBound(range.maxPrice);
      const count = scopePrices.filter(pr => (rMin === null || pr >= rMin) && (rMax === null || pr <= rMax)).length;
      return { ...range, count };
    })
    .filter(r => r.count > 0 || sanitizedFilters.pricePreset === r.key);

  // Sync pricePreset key against current category's pricePresets
  const minStr = String(sanitizedFilters.minPrice ?? '').trim();
  const maxStr = String(sanitizedFilters.maxPrice ?? '').trim();
  if (!minStr && !maxStr) {
    sanitizedFilters.pricePreset = 'all';
  } else {
    const keyCandidate = `${minStr || '0'}-${maxStr}`;
    const matchedPreset = pricePresets.find(p => p.key === keyCandidate);
    sanitizedFilters.pricePreset = matchedPreset ? matchedPreset.key : 'custom';
  }

  // Availability counts inside current non-availability selection
  const availScope = getScopeExcluding('availability');
  let inStockCount = 0;
  let freshCount = 0;
  for (const p of availScope) {
    const { directOffers } = splitProductOffers(p);
    if (directOffers.some(o => o.availability === 'in_stock' || o.available === true)) inStockCount++;
    if (currentOffers(directOffers).length > 0) freshCount++;
  }

  return {
    resolvedCategory: resolvedCat,
    brands,
    storages,
    rams,
    retailers,
    pricePresets,
    priceBounds: {
      min: minBoundVal,
      max: maxBoundVal,
      step: priceStep
    },
    availabilityCounts: {
      all: availScope.length,
      inStock: inStockCount,
      fresh: freshCount
    },
    showBrand: brands.length > 1 || sanitizedFilters.brand !== 'all',
    showStorage: storageAllowedForCat && (storages.length > 1 || sanitizedFilters.storage !== 'all'),
    showRam: ramAllowedForCat && (rams.length > 1 || sanitizedFilters.ram !== 'all'),
    showRetailer: retailers.length > 1 || sanitizedFilters.retailer !== 'all',
    showPricePresets: pricePresets.length > 0,
    sanitizedFilters
  };
}

/**
 * Evergreen Live Amazon Egypt Categories Hub (100% policy-safe: no cached/fabricated Amazon prices).
 */
export const AMAZON_LIVE_CATEGORIES = [
  {
    id: 'amazon-phones',
    titleAr: 'الموبايلات والهواتف الذكية',
    descAr: 'تحقق من الأسعار الآن وتوافر النسخ الأصلية بضمان محلي على أمازون مصر.',
    amazonQuery: 'موبايل 5G 256GB',
    guideHref: '/guides/phones-egypt',
    guideLabelAr: 'دليل شراء الموبايلات'
  },
  {
    id: 'amazon-laptops',
    titleAr: 'اللابتوب وقطع الكمبيوتر والشاشات',
    descAr: 'قارن أحدث عروض اللابتوب ومعالجات Core وRyzen ووحدات NVMe SSD وشاشات الجيمنج.',
    amazonQuery: 'لابتوب 16GB SSD',
    guideHref: '/guides/laptops-egypt',
    guideLabelAr: 'دليل شراء اللابتوب'
  },
  {
    id: 'amazon-tablets-wearables',
    titleAr: 'التابلت والساعات الذكية والسماعات',
    descAr: 'آيباد وجالكسي تاب، ساعات AMOLED ذكية، وسماعات بلوتوث ANC أصلية.',
    amazonQuery: 'سماعات بلوتوث ANC ساعة ذكية',
    guideHref: '/guides/tablets-wearables-egypt',
    guideLabelAr: 'دليل التابلت والسماعات'
  },
  {
    id: 'amazon-gaming',
    titleAr: 'أجهزة الألعاب PlayStation و Xbox',
    descAr: 'أسعار PS5 و Xbox Series X/S و Nintendo Switch وأذرع DualSense الآن في مصر.',
    amazonQuery: 'PlayStation 5 PS5 DualSense',
    guideHref: '/guides/gaming-egypt',
    guideLabelAr: 'دليل شراء أجهزة الألعاب'
  },
  {
    id: 'amazon-appliances',
    titleAr: 'التكييفات والشاشات والأجهزة الكبيرة',
    descAr: 'شاشات 4K UHD وQLED، تكييفات إنفرتر، غسالات، وثلاجات بالتوافر الفوري.',
    amazonQuery: 'تكييف انفرتر شاشة سمارت 4K',
    guideHref: '/guides/appliances-tv-egypt',
    guideLabelAr: 'دليل الشاشات والأجهزة'
  },
  {
    id: 'amazon-small-appliances',
    titleAr: 'أجهزة المطبخ الصغيرة والعناية الشخصية',
    descAr: 'قلايات هوائية، ماكينات قهوة، خلاطات ومفارم، وماكينات حلاقة ومجففات شعر أصلية.',
    amazonQuery: 'قلاية هوائية ماكينة قهوة براون',
    guideHref: '/guides/small-appliances-egypt',
    guideLabelAr: 'دليل المطبخ والعناية'
  },
  {
    id: 'amazon-fashion',
    titleAr: 'الأزياء والملابس والأحذية',
    descAr: 'ملابس رجالي وحريمي وأحذية رياضية وسنيكرز أصلية بالتوافر المباشر في مصر.',
    amazonQuery: 'ملابس احذية رياضية سنيكرز',
    guideHref: '/guides/fashion-egypt',
    guideLabelAr: 'دليل شراء الأزياء'
  }
];

/**
 * Pure Cash vs Installment Calculator Engine for Egyptian Buyers.
 * Handles:
 * - "0% interest" + upfront/percentage administrative fees
 * - Monthly installment vs total installment entry modes
 * - Optional down payment & extra cash discount
 * - Total real cost, EGP difference, flat markup %, and Effective Annual Cost (APR approx)
 */
export function calculateCashVsInstallment({
  cashPrice = 0,
  mode = 'monthly', // 'monthly' | 'total'
  monthlyInstallment = 0,
  totalInstallmentPrice = 0,
  months = 12,
  downPayment = 0,
  adminFeePercent = 0,
  cashDiscountAmount = 0
} = {}) {
  const cleanCash = Math.max(0, Number(cashPrice) || 0);
  const cleanMonths = Math.max(1, Math.min(60, Math.round(Number(months) || 12)));
  const cleanDown = Math.max(0, Number(downPayment) || 0);
  const cleanAdminPct = Math.max(0, Number(adminFeePercent) || 0);
  const cleanCashDiscount = Math.max(0, Math.min(cleanCash, Number(cashDiscountAmount) || 0));
  const cleanMode = mode === 'total' ? 'total' : 'monthly';

  if (cleanCash <= 0) {
    return {
      valid: false,
      error: 'invalid_cash_price'
    };
  }

  const effectiveCashPrice = Math.max(0, cleanCash - cleanCashDiscount);

  let baseInstallmentTotal = 0;
  let nominalMonthly = 0;

  if (cleanMode === 'total') {
    const cleanTotal = Math.max(0, Number(totalInstallmentPrice) || 0);
    if (cleanTotal <= 0) {
      return { valid: false, error: 'invalid_installment_amount' };
    }
    baseInstallmentTotal = cleanTotal;
    nominalMonthly = Math.max(0, cleanTotal - cleanDown) / cleanMonths;
  } else {
    const cleanMonthly = Math.max(0, Number(monthlyInstallment) || 0);
    if (cleanMonthly <= 0) {
      return { valid: false, error: 'invalid_installment_amount' };
    }
    nominalMonthly = cleanMonthly;
    baseInstallmentTotal = cleanDown + cleanMonthly * cleanMonths;
  }

  // Administrative fee is calculated on the financed portion (standard Egyptian bank/BNPL practice)
  const financedBase = Math.max(0, baseInstallmentTotal - cleanDown);
  const adminFeeAmount = financedBase * (cleanAdminPct / 100);
  const totalInstallmentCost = baseInstallmentTotal + adminFeeAmount;
  const effectiveMonthlyPayment = (totalInstallmentCost - cleanDown) / cleanMonths;

  const differenceEgp = totalInstallmentCost - effectiveCashPrice;
  const markupPercent = effectiveCashPrice > 0 ? (differenceEgp / effectiveCashPrice) * 100 : 0;
  const flatAnnualRatePercent = markupPercent * (12 / cleanMonths);
  // Declining-balance effective annual cost approximation: (2 * 12 * extraCost) / (principal * (n + 1))
  const effectiveAnnualCostPercent =
    differenceEgp > 0 && effectiveCashPrice > 0
      ? ((2 * 12 * differenceEgp) / (effectiveCashPrice * (cleanMonths + 1))) * 100
      : 0;

  let verdictCode = 'equal';
  if (differenceEgp >= 1) {
    verdictCode = 'cash_cheaper';
  } else if (differenceEgp <= -1) {
    verdictCode = 'installment_cheaper';
  }

  return {
    valid: true,
    mode: cleanMode,
    months: cleanMonths,
    cashPrice: cleanCash,
    cashDiscountAmount: cleanCashDiscount,
    effectiveCashPrice: Math.round(effectiveCashPrice * 100) / 100,
    downPayment: cleanDown,
    nominalMonthly: Math.round(nominalMonthly * 100) / 100,
    adminFeePercent: cleanAdminPct,
    adminFeeAmount: Math.round(adminFeeAmount * 100) / 100,
    baseInstallmentTotal: Math.round(baseInstallmentTotal * 100) / 100,
    totalInstallmentCost: Math.round(totalInstallmentCost * 100) / 100,
    effectiveMonthlyPayment: Math.round(effectiveMonthlyPayment * 100) / 100,
    differenceEgp: Math.round(differenceEgp * 100) / 100,
    markupPercent: Math.round(markupPercent * 100) / 100,
    flatAnnualRatePercent: Math.round(flatAnnualRatePercent * 100) / 100,
    effectiveAnnualCostPercent: Math.round(effectiveAnnualCostPercent * 100) / 100,
    verdictCode
  };
}

/**
 * Deterministic Watchlist & Price-Drop Alert State Revalidator.
 * Guarantees:
 * - Strictly revalidates against fresh (<48h) in-stock direct cash prices ONLY.
 * - Never presents an old/unavailable price as current (`currentPrice` becomes `null` when unavailable).
 * - Expires/removes stale active alerts when a product becomes unavailable or its price rises above saved/target.
 * - Deduplicates alerts across oscillation cycles (e.g. 12,000 -> 11,000 -> unavailable -> 13,000 -> 12,000 -> 11,000)
 *   so no false or repeated alerts ever fire for a previously alerted price level.
 */
export function evaluateWatchlistState({
  watchlist = {},
  alerts = [],
  catalog = [],
  nowMs = Date.now(),
  maxAgeHours = MAX_VERIFIED_OFFER_AGE_HOURS
} = {}) {
  const nowIso = new Date(nowMs).toISOString();
  const nextWatchlist = {};
  const productByKey = new Map();
  for (const p of catalog || []) {
    const k = p.variantKey || p.id || p.name;
    if (k) productByKey.set(k, p);
  }

  const activeAlertsByKey = new Map();
  for (const a of Array.isArray(alerts) ? alerts : []) {
    if (a?.variantKey && watchlist[a.variantKey]) {
      activeAlertsByKey.set(a.variantKey, a);
    }
  }

  const newlyTriggeredAlerts = [];

  for (const [key, rawEntry] of Object.entries(watchlist || {})) {
    const entry = { ...rawEntry };
    const product = productByKey.get(key);
    const currentLowest = product
      ? getLowestAvailableCashPrice(product, { nowMs, maxAgeHours })
      : null;

    entry.lastCheckedAt = nowIso;
    const seenAlertPrices = Array.isArray(entry.alertedPrices)
      ? [...entry.alertedPrices]
      : typeof entry.lastAlertedPrice === 'number'
        ? [entry.lastAlertedPrice]
        : [];
    const lowestAlertedPrice =
      seenAlertPrices.length > 0 ? Math.min(...seenAlertPrices.filter(n => typeof n === 'number' && n > 0)) : null;

    if (currentLowest === null) {
      // Strictly clear currentPrice so unavailable products NEVER display an old price as current
      entry.currentPrice = null;
      entry.isAvailableNow = false;
      entry.availabilityStatus = 'unavailable';
      // Invalidate any active alert banner for this unavailable product
      activeAlertsByKey.delete(key);
    } else {
      entry.currentPrice = currentLowest;
      entry.lastKnownPrice = currentLowest;
      entry.isAvailableNow = true;

      const baseline = typeof entry.savedPrice === 'number' && entry.savedPrice > 0 ? entry.savedPrice : null;
      const target = typeof entry.targetPriceEgp === 'number' && entry.targetPriceEgp > 0 ? entry.targetPriceEgp : null;

      const belowSaved = baseline !== null && currentLowest < baseline;
      const hitTarget = target !== null && currentLowest <= target;

      if (belowSaved || hitTarget) {
        entry.availabilityStatus = 'dropped';
        const isStrictlyNewDrop =
          !seenAlertPrices.includes(currentLowest) &&
          (lowestAlertedPrice === null || currentLowest < lowestAlertedPrice);

        if (isStrictlyNewDrop) {
          const refOld = baseline ?? target ?? currentLowest;
          const alertObj = {
            id: `${key}::${currentLowest}`,
            variantKey: key,
            productName: product?.name || entry.name,
            oldPrice: refOld,
            newPrice: currentLowest,
            dropAmount: Math.max(0, refOld - currentLowest),
            hitTarget,
            detectedAt: nowIso
          };
          activeAlertsByKey.set(key, alertObj);
          newlyTriggeredAlerts.push(alertObj);
          seenAlertPrices.push(currentLowest);
          entry.lastAlertedPrice = currentLowest;
        } else {
          // Price returned to a previously alerted level (e.g. 12k -> 11k -> unavail -> 13k -> 12k -> 11k):
          // keep alert quiet (no repeated alert!)
          const existing = activeAlertsByKey.get(key);
          if (existing && existing.newPrice !== currentLowest) {
            activeAlertsByKey.delete(key);
          }
        }
      } else {
        entry.availabilityStatus =
          baseline !== null && currentLowest > baseline ? 'above_saved' : 'unchanged';
        // Price rose back to or above saved/target -> expire any stale price-drop banner
        activeAlertsByKey.delete(key);
      }
    }

    entry.alertedPrices = seenAlertPrices;
    nextWatchlist[key] = entry;
  }

  return {
    watchlist: nextWatchlist,
    alerts: [...activeAlertsByKey.values()].sort(
      (a, b) => Date.parse(b.detectedAt || 0) - Date.parse(a.detectedAt || 0)
    ),
    newlyTriggeredAlerts
  };
}

/**
 * Granular Product-Type Taxonomy (prevents incompatible alternatives like recommending
 * a monitor or desktop RAM for a laptop, or a Lenovo tablet for AirPods Pro 3).
 */
export const PRODUCT_TYPE_LABELS_AR = {
  smartphone: 'هاتف ذكي',
  feature_phone: 'هاتف بأزرار',
  laptop: 'لابتوب',
  monitor: 'شاشة كمبيوتر',
  gpu: 'كارت شاشة',
  desktop_ram: 'رامات كمبيوتر',
  ssd_storage: 'وحدة تخزين',
  cpu: 'معالج كمبيوتر',
  motherboard: 'لوحة أم',
  psu: 'مزود طاقة',
  pc_case: 'كيسة كمبيوتر',
  pc_cooler: 'مبرد معالج',
  pc_peripheral: 'ملحق كمبيوتر',
  earbuds: 'سماعات أذن لاسلكية',
  headphones: 'سماعات رأس',
  smartwatch: 'ساعة ذكية',
  tablet: 'تابلت',
  stylus_accessory: 'قلم / ملحق تابلت',
  speaker: 'سماعة سبيكر',
  console: 'جهاز كونسول ألعاب',
  controller: 'ذراع تحكم',
  game_disc: 'ألعاب فيديو',
  mousepad: 'ماوس باد',
  gaming_mouse: 'ماوس جيمنج',
  gaming_keyboard: 'كيبورد جيمنج',
  gaming_headset: 'سماعة ألعاب',
  tv: 'شاشة تلفزيون',
  ac: 'تكييف هواء',
  refrigerator: 'ثلاجة',
  freezer: 'ديب فريزر',
  washer: 'غسالة',
  cooker_oven: 'بوتاجاز / ميكروويف',
  air_fryer: 'قلاية هوائية',
  coffee_maker: 'ماكينة قهوة',
  blender_mixer: 'خلاط / محضر طعام',
  kettle_toaster: 'غلاية / توستر',
  vacuum: 'مكنسة كهربائية',
  iron: 'مكواة',
  personal_care: 'عناية شخصية',
  footwear: 'أحذية وسنيكرز',
  top_apparel: 'ملابس علوية',
  bottom_apparel: 'بنطلونات وجينز',
  outerwear: 'جواكت ومعاطف',
  dress: 'فساتين',
  bag_accessory: 'شنط وإكسسوارات',
  other: 'منتج'
};

export function classifyProductType(productOrTitle, explicitCategory = null) {
  const isObj = productOrTitle && typeof productOrTitle === 'object';
  const title = isObj
    ? [productOrTitle.name, productOrTitle.model, productOrTitle.offers?.[0]?.rawTitle].filter(Boolean).join(' ')
    : String(productOrTitle || '');
  const primaryTitle = title
    .replace(/\b(?:compatible\s+with|designed\s+for|made\s+for|fits|for)\b[\s\S]*$/i, '')
    .replace(/متوافق(?:ة)?\s+مع[\s\S]*$/i, '')
    .trim() || title;
  const cat = explicitCategory || (isObj ? productOrTitle.category : null) || 'phones';
  const t = title.toLowerCase();
  const pt = primaryTitle.toLowerCase();

  // Never trust a misclassified 'phones' category for explicit tablets / laptops / wearables / audio
  if (
    /تابلت|آيباد|ايباد|إكس\s*باد|اكس\s*باد|\b(?:ipad|xpad|galaxy\s*tab|redmi\s*pad|honor\s*pad|xiaomi\s*pad|poco\s*pad|realme\s*pad|lenovo\s*tab|matepad|tablet)\b/i.test(
      pt
    )
  ) {
    return 'tablet';
  }

  if (cat === 'phones') {
    if (/(?:\bairpods\b|\bearbuds\b|\bgalaxy\s*buds\b|\bfreebuds\b|ايربودز|إيربودز)/i.test(pt) && !/(?:هاتف|موبايل|\b(?:iphone|galaxy\s*[saz]|honor|oppo|vivo|xiaomi|redmi|realme|infinix|tecno)\b)/i.test(pt)) {
      return 'earbuds';
    }
    if (/(?:\blaptop\b|\bmacbook\b|\bvictus\b|\bvivobook\b|\bzenbook\b|لابتوب|لاب\s*توب)/i.test(pt)) {
      return 'laptop';
    }
    if (/(?:\bnokia\s+(?:105|106|110|130|150|215|225|235|3210)\b|\bhmd\s+105\b|كشاف|بأزرار|بازرار|feature\s*phone)/i.test(t)) {
      return 'feature_phone';
    }
    return 'smartphone';
  }

  if (cat === 'electronics') {
    // Laptops MUST be matched before GPUs/CPUs because gaming laptops mention RTX & Core/Ryzen!
    if (
      /(?:\blaptop\b|لابتوب|لاب\s*توب|\bnotebook\b|\bmacbook\b|\bvivobook\b|\bzenbook\b|\brog\s+(?:strix|zephyrus|flow)\b|\btuf\s+(?:gaming|a1[456]|f1[56])\b|\bvictus\b|\bomnibook\b|\bideapad\b|\bthinkpad\b|\bthinkbook\b|\blegion\b|\bloq\b|\bprobook\b|\belitebook\b|\binspiron\b|\blatitude\b|\bvostro\b|\bxps\s+1[3456]\b|\bnitro\s+[5v]\b|\bpredator\s+helios\b|\baspire\s+\d|\bswift\s+\d|\bkatana\b|\bcyborg\b|\bthin\s+1[56]\b|\bmatebook\b|\bmagicbook\b|\bsurface\s+laptop\b)/i.test(
        t
      )
    ) {
      return 'laptop';
    }
    if (
      /(?:\bmonitor\b|شاش[ةه]\s*(?:كمبيوتر|العاب|ألعاب|جيمنج)|odyssey\s+g\d|\bultragear\b|\bproart\s+display\b|\bzowie\b|\bgaming\s+monitor\b|\bcurved\s+monitor\b|\b(?:2[247]|3[24])["'\s-]*(?:inch|بوص[ةه])?\s*(?:fast\s+tn|fhd|qhd|wqhd|uhd|4k|ips|va|oled|curved|100hz|120hz|144hz|165hz|180hz|240hz|280hz|360hz)\b)/i.test(
        t
      )
    ) {
      return 'monitor';
    }
    if (/(?:\bgraphics\s*card\b|\bvga\b|\bgpu\b|كرت\s*شاش[ةه]|كارت\s*شاش[ةه]|\bgeforce\s+(?:rtx|gtx)\b|\bradeon\s+rx\b|\brtx\s*[345]0\d{2}\b)/i.test(t) && !/\bfirst\s+boot\b/i.test(t)) {
      return 'gpu';
    }
    if (/(?:\bddr[345]\b|\budimm\b|\bsodimm\b|\bdesktop\s+memory\b|\bram\s+kit\b|\bmemory\s+kit\b|\bfury\s+beast\b|\bvengeance\s+(?:lpx|rgb|ddr)\b|\btrident\s+z\b|\bripjaws\b|رامات?\s*(?:كمبيوتر|لابتوب|ديسكتوب))/i.test(t)) {
      return 'desktop_ram';
    }
    if (/(?:\bnvme\b|\bssd\b|\bhdd\b|\bm\.2\b|\bsata\s*(?:iii|3)\b|\bexternal\s+(?:ssd|hdd|drive)\b|\bflash\s+drive\b|\bmicrosd\b|\bmemory\s+card\b|هارد\s*(?:خارجي|داخلي|ديسك)|وحد[ةه]\s*تخزين)/i.test(t)) {
      return 'ssd_storage';
    }
    if (/(?:\bmotherboard\b|ماذربورد|لوح[ةه]\s*(?:أم|ام)|\b(?:a520|b450|b550|b650|b760|b850|h610|z690|z790|x670|x870)[a-z0-9-]*\b)/i.test(t)) {
      return 'motherboard';
    }
    if (/(?:\bpower\s*supply\b|\bpsu\b|باور\s*سبلاي|مزود\s*طاق[ةه]|\b(?:450|500|550|600|650|700|750|850|1000|1200)w\b.*\b(?:80\+|bronze|gold|platinum|modular)\b)/i.test(t)) {
      return 'psu';
    }
    if (/(?:\bpc\s*case\b|\bmid\s*tower\b|\bfull\s*tower\b|\bchassis\b|كيس[ةه]\s*(?:كمبيوتر|جيمنج))/i.test(t)) {
      return 'pc_case';
    }
    if (/(?:\bliquid\s*cooler\b|\bcpu\s*cooler\b|\bair\s*cooler\b|\baio\s*cooler\b|مبرد\s*(?:معالج|مائي|هوائي))/i.test(t)) {
      return 'pc_cooler';
    }
    if (/(?:\bprocessor\b|\bcpu\b|معالج\s*(?:كمبيوتر|مكتبي)|\b(?:ryzen\s+[3579]\s+\d{4}|core\s+i[3579]-\d{4,5}|core\s+ultra\s+[579]\s+\d{3}k?)\b)/i.test(t)) {
      return 'cpu';
    }
    if (/(?:\bmouse\b|\bkeyboard\b|\bwebcam\b|\brouter\b|\bswitch\b|\bmesh\b|\badapter\b|\bcharger\b|\bpower\s*bank\b|\bcable\b|\bhub\b|\bdock\b|\bprinter\b|\bscanner\b|ماوس|كيبورد|راوتر|سويتش|شاحن|باور\s*بانك|طابع[ةه])/i.test(t)) {
      return 'pc_peripheral';
    }
    return 'other';
  }

  if (cat === 'tablets-wearables') {
    if (
      /(?:\bapple\s*pencil\b|\bstylus\b|قلم\s*(?:ذكي|آبل|ابل|تابلت)|\bkeyboard\s+cover\b|\bmagic\s+keyboard\b|\bstrap\b|\bband\s+for\b)/i.test(
        pt
      )
    ) {
      return 'stylus_accessory';
    }
    if (/(?:\bipad\b|\bxpad\b|\btablet\b|\bgalaxy\s+tab\b|\btab\s+[a-z0-9]+\b|\bmatepad\b|\bredmi\s+pad\b|\bhonor\s+pad\b|\bxiaomi\s+pad\b|\bpoco\s+pad\b|\brealme\s+pad\b|\blenovo\s+tab\b|تابلت|ميت\s*باد|آيباد|ايباد|اى\s*باد|إكس\s*باد|اكس\s*باد|(?:^|\s)تاب(?:\s|$))/i.test(pt)) {
      return 'tablet';
    }
    if (/(?:\bairpods\b|\bearbuds\b|\bgalaxy\s*buds\b|\bfreebuds\b|\bredmi\s*buds\b|\brealme\s*buds\b|\bsoundcore\b.*\b(?:liberty|r50i|p20i|p30i|p40i|a20i|a30i|nc)\b|\btws\b|\bin-ear\b|ايربودز|إيربودز|سماعات?\s*(?:أذن|اذن|ايربودز|بلوتوث\s*لاسلكية))/i.test(pt)) {
      return 'earbuds';
    }
    if (/(?:\bheadphone\b|\bheadphones\b|\bover-ear\b|\bon-ear\b|\bheadset\b|سماع[ةه]\s*(?:رأس|راس|ألعاب|العاب))/i.test(pt)) {
      return 'headphones';
    }
    if (/(?:\bsmart\s*watch\b|\bapple\s*watch\b|\bgalaxy\s*watch\b|\bwatch\s+(?:fit|gt|ultra|se|series|x\d|pro|\d)\b|\bmi\s+band\b|\bsmart\s+band\b|ساع[ةه]\s*ذكي[ةه]|سوار\s*ذكي)/i.test(pt)) {
      return 'smartwatch';
    }
    if (/(?:\bspeaker\b|\bsoundbar\b|سبيكر|مكبر\s*صوت)/i.test(pt)) {
      return 'speaker';
    }
    return 'other';
  }

  if (cat === 'gaming') {
    if (/(?:\bgift\s*card\b|بطاق[ةه]\s*(?:هدايا|ستور))/i.test(t)) {
      return 'other';
    }
    if (/(?:\bmouse\s*pad\b|\bmousepad\b|ماوس\s*باد|بساط\s*ماوس)/i.test(t)) {
      return 'mousepad';
    }
    if (/(?:\bcd\s+game\b|\bgame\s+cd\b|\bgame\s+disc\b|\bblu-?ray\b|\bps[45]\s+game\b|\bfor\s+ps[45]\s+cd\b|(?:^|\s)cd\s+(?:fifa|ea\s*fc|spider|gta|god\s*of\s*war|call\s*of\s*duty|resident|elden|fc\s*2\d)|لعب[ةه]\s*(?:بلايستيشن|بلاي\s*ستيشن|إكس\s*بوكس)|شريط\s*(?:بلايستيشن|بلاي\s*ستيشن))/i.test(t)) {
      return 'game_disc';
    }
    if (/(?:\bheadset\b|\bheadphone\b|\bearphone\b|سماع[ةه])/i.test(pt)) {
      return 'gaming_headset';
    }
    if (/(?:\bdualsense\b|\bdualshock\b|\bcontroller\b|\bgamepad\b|\bjoystick\b|\bracing\s*wheel\b|\bg29\b|\bg923\b|دوال\s*سينس|دوال\s*شوك|جيم\s*باد|ذراع\s*تحكم|يد\s*تحكم|عجل[ةه]\s*قياد[ةه])/i.test(t)) {
      return 'controller';
    }
    if (/(?:\bmonitor\b|شاش[ةه]\s*(?:VA|IPS|FHD|QHD|ألعاب|العاب|جيمنج|\S+\s+مقاس))/i.test(t)) {
      return 'monitor';
    }
    if (/(?:\bmouse\b|\bg102\b|\bg305\b|\bg502\b|\bdeathadder\b|\bviper\b|ماوس)/i.test(pt)) {
      return 'gaming_mouse';
    }
    if (/(?:\bkeyboard\b|كيبورد|لوح[ةه]\s*مفاتيح)/i.test(pt)) {
      return 'gaming_keyboard';
    }
    if (/(?:\bplaystation\s*[®™]?\s*[45]\b|\bps5\b|\bxbox\s*series\b|\bnintendo\s*switch\b|\bsteam\s*deck\b|\brog\s*ally\b|\blegion\s*go\b|\bhandheld\b.*\bconsole\b|\bgaming\s+console\b|بلايستيشن|كونسول)/i.test(pt)) {
      return 'console';
    }
    return 'other';
  }

  if (cat === 'appliances') {
    if (/(?:\btv\b|\bsmart\s*tv\b|\bqled\b|\boled\b|\buhd\b|تلفزيون|تليفزيون|شاش[ةه]\s*(?:سمارت|تلفزيون|تليفزيون|4k|uhd|qled|led))/i.test(t)) {
      return 'tv';
    }
    if (/(?:\bair\s*conditioner\b|تكييف|مكيف|حصان|\binverter\b.*\bhp\b)/i.test(t)) {
      return 'ac';
    }
    if (/(?:\bdeep\s*freezer\b|\bfreezer\b|ديب\s*فريزر|فريزر\s*أفقي|فريزر\s*رأسي)/i.test(t) && !/ثلاج[ةه]|refrigerator|fridge/i.test(t)) {
      return 'freezer';
    }
    if (/(?:\brefrigerator\b|\bfridge\b|ثلاج[ةه])/i.test(t)) {
      return 'refrigerator';
    }
    if (/(?:\bwashing\s*machine\b|\bwasher\b|\bdishwasher\b|غسال[ةه])/i.test(t)) {
      return 'washer';
    }
    if (/(?:\bcooker\b|\boven\b|\bmicrowave\b|\bhob\b|\bhood\b|بوتاجاز|فرن|ميكروويف|مسطح|شفاط)/i.test(t)) {
      return 'cooker_oven';
    }
    return 'other';
  }

  if (cat === 'small-appliances') {
    if (/(?:\bair\s*fryer\b|قلاي[ةه]\s*(?:هوائي[ةه]|سمارت\s*اير)|مقلا[ةه]\s*هوائي[ةه])/i.test(t)) return 'air_fryer';
    if (/(?:\bcoffee\b|\bespresso\b|\bnespresso\b|قهو[ةه]|إسبريسو|اسبريسو|نسكافيه)/i.test(t)) return 'coffee_maker';
    if (/(?:\bblender\b|\bmixer\b|\bchopper\b|\bfood\s*processor\b|\bjuicer\b|خلاط|مفرم[ةه]|كب[ةه]|مضرب|محضر\s*طعام|عجان|عصار[ةه])/i.test(t)) {
      return 'blender_mixer';
    }
    if (/(?:\bkettle\b|\btoaster\b|\bsandwich\b|\bwaffle\b|غلاي[ةه]|كاتل|توستر|ساندوتش)/i.test(t)) return 'kettle_toaster';
    if (/(?:\bvacuum\b|مكنس[ةه])/i.test(t)) return 'vacuum';
    if (/(?:\biron\b|\bsteamer\b|مكوا[ةه])/i.test(t)) return 'iron';
    if (/(?:\bshaver\b|\btrimmer\b|\bsmarttrimmer\b|\bhair\s*clipper\b|\bepilator\b|\bhair\s*dryer\b|\bstraightener\b|\bcurler\b|\bgrooming\b|حلاق[ةه]|ماكين[ةه]\s*قص\s*الشعر|مجفف\s*(?:الشعر|شعر)|مكوا[ةه]\s*شعر|استشوار)/i.test(t)) {
      return 'personal_care';
    }
    return 'other';
  }

  if (cat === 'fashion') {
    if (/(?:\bshoes?\b|\bsneakers?\b|\bboots?\b|\bsandals?\b|\bslippers?\b|\bloafers?\b|\bmules?\b|\bheels?\b|\bflats?\b|\btrainers?\b|حذاء|أحذية|احذية|كوتشي|سنيكرز|صندل|شبشب|بوت)/i.test(t)) {
      return 'footwear';
    }
    if (/(?:\bjackets?\b|\bcoats?\b|\bblazers?\b|\bvests?\b|\bcardigans?\b|\bparkas?\b|جاكيت|معطف|بالطو|بليزر)/i.test(t)) {
      return 'outerwear';
    }
    if (/(?:\bjeans\b|\bpants?\b|\btrousers?\b|\bshorts?\b|\bjoggers?\b|\bleggings?\b|\bskirts?\b|جينز|بنطلون|شورت|جيب[ةه]|تنور[ةه])/i.test(t)) {
      return 'bottom_apparel';
    }
    if (/(?:\bdress(?:es)?\b|\babayas?\b|\bjumpsuits?\b|فستان|عباي[ةه]|دريس)/i.test(t)) {
      return 'dress';
    }
    if (/(?:\bbags?\b|\bbackpacks?\b|\bwallets?\b|\bbelts?\b|\bcaps?\b|\bhats?\b|\bscar(?:f|ves)\b|شنط[ةه]|حقيب[ةه]|محفظ[ةه]|حزام)/i.test(t)) {
      return 'bag_accessory';
    }
    if (/(?:\bt-?shirts?\b|\bover\s*shirts?\b|\bshirts?\b|\bpolos?\b|\bsweatshirts?\b|\bhoodies?\b|\bpullovers?\b|\bsweaters?\b|\bblouses?\b|\btops?\b|\btanks?\b|تيشيرت|قميص|بولو|سويتشيرت|هودي|بلوفر|بلوز[ةه])/i.test(t)) {
      return 'top_apparel';
    }
    return 'other';
  }

  return 'other';
}

/**
 * Finds genuinely compatible live (<48h, in_stock) alternatives for a product.
 * Strictly requires exact productType match (e.g., laptop -> laptop, earbuds -> earbuds)
 * and same condition before ranking by retailer coverage, spec compatibility, and price closeness.
 * Returns [] honestly when no suitable compatible alternative exists.
 */
export function findCompatibleAlternatives(
  targetProduct,
  catalog = [],
  { limit = 3, maxPriceDeltaRatio = 0.35, nowMs = Date.now(), maxAgeHours = MAX_VERIFIED_OFFER_AGE_HOURS } = {}
) {
  if (!targetProduct || !Array.isArray(catalog) || catalog.length === 0) return [];
  const targetType = classifyProductType(targetProduct);
  // Never guess compatible alternatives for unclassified "other" items across mixed catalogs
  if (!targetType || targetType === 'other') return [];

  const targetKey = targetProduct.variantKey || targetProduct.id || targetProduct.pageId;
  const targetCond = targetProduct.condition || 'new';
  const targetLive = getLowestAvailableCashPrice(targetProduct, { nowMs, maxAgeHours });
  const targetAnchorPrice = targetLive ?? getLastKnownArchivedPrice(targetProduct);
  if (targetAnchorPrice === null || targetAnchorPrice <= 0) return [];

  const targetModelNorm = String(targetProduct.model || targetProduct.name || '').trim().toLowerCase();
  const targetRamGb = targetProduct.ram ? parseCapacityRankGb(targetProduct.ram) : null;
  const targetStorageGb = targetProduct.storage ? parseCapacityRankGb(targetProduct.storage) : null;

  const candidates = [];
  for (const other of catalog) {
    if (!other) continue;
    const otherKey = other.variantKey || other.id || other.pageId;
    if (otherKey === targetKey) continue;
    if ((other.category || 'phones') !== (targetProduct.category || 'phones')) continue;
    if ((other.condition || 'new') !== targetCond) continue;

    // Strict product-type gate BEFORE budget matching
    const otherType = classifyProductType(other);
    if (otherType !== targetType) continue;

    // Exclude sibling storage/RAM variants of the exact same model (they have their own switcher)
    const otherModelNorm = String(other.model || other.name || '').trim().toLowerCase();
    if (targetModelNorm && otherModelNorm && otherModelNorm === targetModelNorm) continue;

    const otherLiveOffers = currentOffers(other.offers || [], { nowMs, maxAgeHours });
    if (otherLiveOffers.length === 0) continue;
    const otherLow = getLowestAvailableCashPrice(other, { nowMs, maxAgeHours });
    if (otherLow === null || otherLow <= 0) continue;

    const priceRatio = Math.abs(otherLow - targetAnchorPrice) / Math.max(targetAnchorPrice, 1);
    if (priceRatio > maxPriceDeltaRatio) continue;

    const distinctStores = new Set(otherLiveOffers.map(o => o.merchantId || o.retailer).filter(Boolean)).size;

    // Spec proximity bonus (0..1, lower is closer)
    let specPenalty = 0;
    if (targetRamGb && Number.isFinite(targetRamGb) && other.ram) {
      const oRam = parseCapacityRankGb(other.ram);
      if (Number.isFinite(oRam) && oRam !== targetRamGb) specPenalty += 0.15;
    }
    if (targetStorageGb && Number.isFinite(targetStorageGb) && other.storage) {
      const oSto = parseCapacityRankGb(other.storage);
      if (Number.isFinite(oSto) && oSto !== targetStorageGb) specPenalty += 0.1;
    }

    candidates.push({
      product: other,
      productType: otherType,
      low: otherLow,
      stores: distinctStores,
      priceRatio,
      score: (distinctStores >= 2 ? -0.35 : 0) + priceRatio + specPenalty
    });
  }

  candidates.sort((a, b) => a.score - b.score || Math.abs(a.low - targetAnchorPrice) - Math.abs(b.low - targetAnchorPrice));
  return candidates.slice(0, limit);
}

/**
 * Pure price-history analyzer:
 * - Drops invalid/missing/future timestamps so blank dates NEVER render.
 * - Explicitly distinguishes multi-day historical observations (for the same retailer)
 *   from same-day cross-retailer price differences.
 */
export function analyzePriceHistory(historyRows = [], { nowMs = Date.now() } = {}) {
  const validRows = (Array.isArray(historyRows) ? historyRows : [])
    .map(r => {
      const rawDate = r?.checkedAt || r?.recordedAt || r?.date || null;
      const ts = rawDate ? Date.parse(rawDate) : Number.NaN;
      const cashPrice = Number(r?.cashPrice ?? r?.price);
      if (!Number.isFinite(cashPrice) || cashPrice <= 0) return null;
      if (!Number.isFinite(ts) || ts <= 0 || ts > nowMs + 60000) return null;
      return {
        retailer: r.retailer || 'متجر',
        cashPrice,
        checkedAt: new Date(ts).toISOString(),
        ts,
        dayKey: new Date(ts).toISOString().slice(0, 10),
        availability: r.availability || 'in_stock'
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.ts - b.ts);

  if (validRows.length === 0) {
    return {
      mode: 'empty',
      validRows: [],
      distinctDays: [],
      retailers: [],
      seriesByRetailer: new Map(),
      minPrice: null,
      maxPrice: null,
      hasMultiDaySameRetailer: false,
      isSameDayOnly: false
    };
  }

  const seriesByRetailer = new Map();
  for (const row of validRows) {
    if (!seriesByRetailer.has(row.retailer)) seriesByRetailer.set(row.retailer, []);
    seriesByRetailer.get(row.retailer).push(row);
  }

  const distinctDays = [...new Set(validRows.map(r => r.dayKey))];
  const retailers = [...seriesByRetailer.keys()];
  const hasMultiDaySameRetailer =
    distinctDays.length >= 2 &&
    retailers.some(ret => new Set(seriesByRetailer.get(ret).map(x => x.dayKey)).size >= 2);

  let mode = 'single_observation';
  if (hasMultiDaySameRetailer) {
    mode = 'time_series';
  } else if (distinctDays.length >= 2 && retailers.length >= 2) {
    mode = 'multi_date_cross_store';
  } else if (retailers.length >= 2) {
    mode = 'same_day_cross_store';
  }

  const prices = validRows.map(r => r.cashPrice);
  return {
    mode,
    validRows,
    distinctDays,
    retailers,
    seriesByRetailer,
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
    hasMultiDaySameRetailer,
    isSameDayOnly: distinctDays.length === 1
  };
}

/**
 * Evaluates honest per-product retailer comparison coverage, estimated pre-shipping savings,
 * and cross-retailer warranty disclosure using strictly eligible live (<48h, in_stock) offers.
 */
export function evaluateProductSavings(product, { nowMs = Date.now(), maxAgeHours = MAX_VERIFIED_OFFER_AGE_HOURS } = {}) {
  const { directOffers } = splitProductOffers(product || {});
  const live = currentOffers(directOffers, { nowMs, maxAgeHours });

  // Deduplicate by distinct retailer (keep cheapest live offer per retailer)
  const bestByStore = new Map();
  for (const o of live) {
    const price = o.cashPrice ?? o.price;
    if (!Number.isFinite(price) || price <= 0) continue;
    const storeKey = String(o.merchantId || o.retailer || '').toLowerCase();
    if (!storeKey) continue;
    const prev = bestByStore.get(storeKey);
    if (!prev || price < (prev.cashPrice ?? prev.price)) {
      bestByStore.set(storeKey, o);
    }
  }

  const distinctOffers = [...bestByStore.values()].sort(
    (a, b) => (a.cashPrice ?? a.price) - (b.cashPrice ?? b.price)
  );
  const retailerCount = distinctOffers.length;

  // Determine latest actual observation timestamp across direct offers (never deployment time!)
  const validObservationTimes = directOffers
    .map(o => Date.parse(o.checkedAt || 0))
    .filter(ts => Number.isFinite(ts) && ts > 0 && ts <= nowMs + 60000);
  const latestObservationAt =
    validObservationTimes.length > 0 ? new Date(Math.max(...validObservationTimes)).toISOString() : null;

  if (retailerCount === 0) {
    return {
      status: 'no_live_offers',
      retailerCount: 0,
      lowestOffer: null,
      highestOffer: null,
      estimatedSavingsEgp: 0,
      estimatedSavingsPercent: 0,
      beforeShipping: true,
      hasWarrantyDifference: false,
      warrantyLabels: [],
      latestObservationAt,
      honestCoverageLabelAr: 'لا توجد عروض متاحة ومؤكدة خلال آخر ٤٨ ساعة حاليًا'
    };
  }

  const lowestOffer = distinctOffers[0];
  const highestOffer = distinctOffers[distinctOffers.length - 1];
  const lowPrice = lowestOffer.cashPrice ?? lowestOffer.price;
  const highPrice = highestOffer.cashPrice ?? highestOffer.price;
  const warrantyKeys = [
    ...new Set(distinctOffers.map(o => o.warranty || product?.warranty || 'unverified'))
  ];
  const warrantyLabels = [
    ...new Set(distinctOffers.map(o => formatWarrantyLabelAr(o, product)))
  ];
  const hasWarrantyDifference = warrantyKeys.length > 1;

  if (retailerCount === 1) {
    return {
      status: 'single_store',
      retailerCount: 1,
      lowestOffer,
      highestOffer: lowestOffer,
      estimatedSavingsEgp: 0,
      estimatedSavingsPercent: 0,
      beforeShipping: true,
      hasWarrantyDifference: false,
      warrantyLabels,
      latestObservationAt,
      honestCoverageLabelAr: `عرض موثق من متجر واحد فقط حاليًا (${lowestOffer.retailer}) — لا توجد مقارنة متعددة المتاجر بعد`
    };
  }

  const estimatedSavingsEgp = Math.max(0, Math.round(highPrice - lowPrice));
  const estimatedSavingsPercent = highPrice > 0 ? Math.round((estimatedSavingsEgp / highPrice) * 100) : 0;

  return {
    status: 'multi_store',
    retailerCount,
    lowestOffer,
    highestOffer,
    estimatedSavingsEgp,
    estimatedSavingsPercent,
    beforeShipping: true,
    hasWarrantyDifference,
    warrantyLabels,
    latestObservationAt,
    honestCoverageLabelAr: `مقارنة متاحة الآن عبر ${retailerCount} متاجر مستقلة`
  };
}




