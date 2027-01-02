// Official KDP paperback trim registry. Values are the documented supported
// trim sizes; availability still varies by ink, paper and marketplace, so the
// registry is advisory. Re-verify against the official page on each review.
export const registry = {
  reviewed: '2026-12-16',
  source: 'https://kdp.amazon.com/en_US/help/topic/G201834180',
  pageBounds: { min: 24, max: 828 },
  version: '2026-12-16.1',
  hardcover: [[5.5,8.5],[6,9],[6.14,9.21],[7,10],[8.25,11]],
  japan: [[4.06,7.17],[4.13,6.81],[4.41,6.85],[5,7.4],[5.04,7.17],[5.83,8.27],
    [5.98,8.58],[5.98,8.94],[7.17,10.12],[7.17,8.11],[8.27,10.12],[8.27,11.69]],
  trims: [
    [5, 8], [5.06, 7.81], [5.25, 8], [5.5, 8.5], [6, 9], [6.14, 9.21],
    [6.69, 9.61], [7, 10], [7.44, 9.69], [7.5, 9.25], [8, 10],
    [8.25, 6], [8.25, 8.25], [8.5, 8.5], [8.27, 11.69], [8.5, 11],
  ],
};
export function trimMatch(w, h, tol = 0.02) {
  if (![w, h].every(v => Number.isFinite(v) && v > 0)) throw new Error('Positive dimensions required');
  const exact = registry.trims.find(([tw, th]) => Math.abs(tw - w) <= tol && Math.abs(th - h) <= tol);
  return { supported: !!exact, exact: exact ? { w: exact[0], h: exact[1] } : null };
}
export function trimNote(w, h, lang) {
  const ar = lang === 'ar';
  const m = trimMatch(w, h);
  if (m.supported) return ar
    ? 'المقاس المختار مدرج في قائمة المقاسات الرسمية؛ قد يختلف التوفر حسب نوع الحبر والورق والسوق.'
    : 'The selected trim is in the documented list; availability still varies by ink, paper and marketplace.';
  return ar
    ? 'تنبيه: المقاس المختار غير مدرج في قائمة المقاسات الورقية الرسمية الموثقة. تحقق من القائمة الرسمية قبل الإعداد.'
    : 'Notice: the selected trim is not in the documented official paperback list. Verify the official list before preparing files.';
}

// Match the selected nominal size exactly. Measurement tolerance belongs to PDF geometry.
export function printProfile({format, market, ink, width, height}, bounds) {
  const jp = market === 'amazon.co.jp', hard = format === 'hardcover';
  if (!['amazon.com','amazon.co.jp'].includes(market) || !['paperback','hardcover'].includes(format)
    || ![width,height].every(v => Number.isFinite(v) && v > 0)) throw Error('Invalid print profile');
  const sizes = hard ? registry.hardcover : jp ? registry.japan : registry.trims;
  const listed = sizes.some(([w,h])=>width===w && height===h);
  let status = 'listed';
  if (jp && hard) status = 'binding';
  else if (hard && !listed) status = 'hard-trim';
  else if (!hard && (width<4 || width>8.5 || height<6 || height>11.69)) status = 'trim-range';
  else if (jp && ink === 'standard-color') status = 'paper';
  else if (!listed) status = 'custom';
  else if (!bounds.available) status = 'paper';
  return {format, market, ink, width, height, status, version:registry.version, reviewed:registry.reviewed,
    min:status==='listed'?bounds.min:null, max:status==='listed'?bounds.max:null,
    sources:[registry.source,'https://kdp.amazon.com/en_US/help/topic/G201857950']};
}

export function applyProfile(report, profile) {
  const {format,market,width,height,ink,status,min,max} = profile;
  const paper = {
    'bw-white':['Black ink on white paper','حبر أسود على ورق أبيض'],
    'bw-cream':['Black ink on cream paper','حبر أسود على ورق كريمي'],
    'bw-groundwood':['Black ink on groundwood paper','حبر أسود على ورق لبّ الخشب'],
    'standard-color':['Standard color','ألوان قياسية'],
    'premium-color':['Premium color','ألوان فاخرة']
  }[ink] || ['Unknown print option','خيار طباعة غير معروف'];
  const hard = format === 'hardcover';
  const label = [market,width+' × '+height+' in',hard?'Hardcover':'Paperback',paper[0]].join(' · ');
  const arabicLabel = [market,width+' × '+height+' بوصة',hard?'غلاف صلب':'غلاف ورقي',paper[1]].join(' · ');
  const f = report.findings;
  report.printProfile = profile;
  // Replace the generic paperback count with the selected combination.
  f.errors = f.errors.filter(([code])=>code!=='page-count');
  const issues = {
    binding:['Hardcover is unavailable on KDP Japan. Select paperback or check your KDP region.','الغلاف الصلب غير متاح على KDP اليابان. اختر الورقي أو راجع منطقة حسابك.'],
    'hard-trim':['Choose a listed hardcover size in inches (5.5 × 8.5, 6 × 9, 6.14 × 9.21, 7 × 10 or 8.25 × 11).','اختر مقاسًا للغلاف الصلب بالبوصة من 5.5 × 8.5 أو 6 × 9 أو 6.14 × 9.21 أو 7 × 10 أو 8.25 × 11.'],
    'trim-range':['Use a paperback width of 4–8.5 in and height of 6–11.69 in.','اضبط عرض الكتاب الورقي بين 4 و8.5 وارتفاعه بين 6 و11.69 بوصة.'],
    paper:['This paper or ink is unavailable for this selection. Change the ink or paper.','الحبر أو الورق غير متاح للاختيار الحالي. غيّر نوع الحبر أو الورق.'],
    custom:['Custom size. Verify the page limits in KDP before upload.','مقاس مخصص. راجع حدود عدد الصفحات في KDP قبل الرفع.']
  };
  if (status!=='listed') {
    const [en,ar]=issues[status];
    (status==='custom'?f.notChecked:f.errors).push([status,label+' — '+en,ar+' — '+arabicLabel]);
    if (format==='paperback' && (report.pages<24 || report.pages>828))
      f.errors.push(['page-count','Paperback page count must be within 24–828.','عدد صفحات الكتاب الورقي يجب أن يكون بين 24 و828.']);
  } else if (report.pages<min || report.pages>max) {
    f.errors.push(['page-range',label+' — '+report.pages+' pages. Adjust to '+min+'–'+max+' or change the print settings.',
      'عدد الصفحات '+report.pages+'. عدّل العدد ليكون بين '+min+' و'+max+' أو غيّر إعدادات الطباعة. '+arabicLabel]);
  }
  f.info.push(['profile',label+' · Rules reviewed '+profile.reviewed,'مراجعة القواعد '+profile.reviewed+' · '+arabicLabel]);
}
