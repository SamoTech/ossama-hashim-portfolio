// Official KDP ink and paper combinations with page-count bounds. Values are
// the documented supported combinations; availability still varies by trim,
// marketplace and format, so the registry is advisory. Re-verify against the
// official page on each review date.
export const inkPaperRegistry = {
  reviewed: '2026-12-16',
  source: 'https://kdp.amazon.com/en_US/help/topic/G201834180',
  submissionSource: 'https://kdp.amazon.com/en_US/help/topic/G201857950',
  paperback: {
    'bw-white': { bounds: [24, 828] },
    'bw-cream': { bounds: [24, 776] },
    'bw-groundwood': { bounds: [24, 812] },
    'standard-color': { bounds: [72, 600] },
    'premium-color': { bounds: [24, 828] },
  },
  hardcover: {
    'bw-white': { bounds: [75, 550] },
    'bw-cream': { bounds: [75, 550] },
    'premium-color': { bounds: [75, 550] },
  },
  // Paperback Submission Guidelines, Amazon.com table. The 10.12-inch
  // row is exclusive to the separate Japanese table.
  exceptions: {
    '8.25x6': { 'bw-white': [24, 800], 'bw-cream': [24, 750], 'bw-groundwood': [24, 784], 'premium-color': [24, 800] },
    '8.25x8.25': { 'bw-white': [24, 800], 'bw-cream': [24, 750], 'bw-groundwood': [24, 784], 'premium-color': [24, 800] },
    '8.5x11': { 'bw-white': [24, 590], 'bw-cream': [24, 550], 'bw-groundwood': [24, 578], 'standard-color': [72, 600], 'premium-color': [24, 590] },
    '8.5x8.5': { 'bw-white': [24, 590], 'bw-cream': [24, 550], 'bw-groundwood': [24, 578], 'standard-color': [72, 600], 'premium-color': [24, 590] },
    '8.27x11.69': { 'bw-white': [24, 780], 'bw-cream': [24, 730], 'bw-groundwood': [24, 764], 'standard-color': null, 'premium-color': [24, 590] },
    '8.27x10.12': { 'bw-white': [24, 780], 'bw-cream': [24, 730], 'bw-groundwood': [24, 764], 'standard-color': null, 'premium-color': [24, 780] },
  },
};
export function comboKey(w, h) {
  const round = v => Math.round(v * 100) / 100;
  return round(w) + 'x' + round(h);
}
export function comboBounds(inkId, format, w = 6, h = 9, market = 'amazon.com') {
  const set = inkPaperRegistry[format];
  if (!set) throw new Error('Unknown format');
  const base = Object.hasOwn(set, inkId) ? set[inkId] : null;
  // The exception rows are from the paperback table; hardcover keeps its own bounds.
  const exc = format === 'paperback' ? inkPaperRegistry.exceptions[comboKey(w, h)] : null;
  if (format === 'paperback' && market === 'amazon.co.jp') {
    if (inkId === 'standard-color') return { available: false, min: null, max: null };
    if (comboKey(w, h) === '8.27x11.69' && inkId === 'premium-color') return { available: true, min: 24, max: 780 };
  }
  const row = exc && Object.hasOwn(exc, inkId) ? exc[inkId] : (base ? base.bounds : null);
  if (!row) return { available: false, min: null, max: null };
  return { available: true, min: row[0], max: row[1] };
}
export function comboNote(lang) {
  return lang === 'ar'
    ? 'تختلف الحدود حسب المقاس والسوق. عند مقاس 6 × 9 بوصات على Amazon.com: أبيض وأسود 24-828 (ورق أبيض) و24-776 (كريمي) و24-812 (groundwood)؛ اللون القياسي 72-600 (ورقي فقط)؛ اللون الفاخر 24-828؛ الغلاف الصلب 75-550. يُثبَّت نوع الحبر بعد النشر. المصدر: صفحة Print Options الرسمية (تمت المراجعة 2026-12-16).'
    : 'Limits vary by trim and market. For 6 × 9 inches on Amazon.com: black & white 24-828 (white paper), 24-776 (cream), 24-812 (groundwood); standard color 72-600 (paperback only); premium color 24-828; hardcover 75-550. Ink type is locked after publication. Source: official Print Options page (reviewed 2026-12-16).';
}
