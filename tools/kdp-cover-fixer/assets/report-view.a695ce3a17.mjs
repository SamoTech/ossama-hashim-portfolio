// Turns the interior findings into the same card list the cover check uses.
const how = {
  'page-count': ['Add or remove pages, or choose another format.', 'زد الصفحات أو قللها أو اختر صيغة أخرى.'],
  dimensions: ['Set the page size in the document itself, then export at actual size.', 'اضبط مقاس الصفحة في المستند نفسه ثم صدّر بالحجم الفعلي.'],
  'mixed-size': ['Give every page the same size. Merged files are the usual cause.', 'اجعل كل الصفحات بمقاس واحد. دمج الملفات هو السبب المعتاد.'],
  dpi: ['Replace the picture with a larger original or print it smaller.', 'استبدل الصورة بأصل أكبر أو اطبعها بمساحة أصغر.'],
  'out-of-page': ['Move the content inside the page, or confirm it is artwork meant to be cut off.', 'انقل المحتوى إلى داخل الصفحة، أو تأكد أنه رسم مقصود قصه.'],
  gutter: ['Widen the inside margin so words stay clear of the binding.', 'وسّع الهامش الداخلي حتى تبتعد الكلمات عن التجليد.'],
  'outer-margin': ['Move text, page numbers and headers further in.', 'أبعد النص وأرقام الصفحات والرأس إلى الداخل.'],
  'blank-pages': ['Keep them if you planned them. Otherwise delete them and recalculate the cover.', 'اتركها إن كانت مقصودة، وإلا احذفها وأعد حساب الغلاف.'],
  'duplicate-pages': ['Compare the pages listed. Repeated templates are fine.', 'قارن الصفحات المذكورة. القوالب المتكررة لا مشكلة فيها.'],
  'thin-lines': ['Make lines 0.75 pt or thicker.', 'اجعل الخطوط 0.75 نقطة أو أكثر.'],
  transparency: ['Export with flattened transparency.', 'صدّر الملف مع تسطيح الشفافية.'],
  rotation: ['Check that these pages should be sideways.', 'تأكد أن هذه الصفحات يجب أن تكون مدارة.'],
};
export function reportCards(r, combo, ar = false) {
  const t = (a, b) => ar ? a : b, text = f => f[ar ? 2 : 1], advice = f => how[f[0]]?.[ar ? 1 : 0] || '', cards = [];
  const add = (level, code, title, detail = '') => cards.push({ level, code, title, detail });
  for (const f of r.findings.errors) add('fail', f[0], text(f), advice(f));
  if (!r.printProfile && !combo.available) add('fail', 'paper', t('هذا الحبر والورق غير متاح لهذه الصيغة أو المقاس.', 'This ink and paper is not offered for this format or size.'), t('اختر تركيبة أخرى.', 'Choose another combination.'));
  else if (!r.printProfile && (r.pages < combo.min || r.pages > combo.max)) add('fail', 'page-range', t('عدد الصفحات ' + r.pages + ' خارج المسموح، وهو من ' + combo.min + ' إلى ' + combo.max + '.', r.pages + ' pages is outside the allowed range of ' + combo.min + ' to ' + combo.max + '.'), t('غيّر الورق أو الصيغة أو عدد الصفحات.', 'Change the paper, the format or the number of pages.'));
  for (const f of r.findings.warnings) add('review', f[0], text(f), advice(f));
  for (const f of r.findings.notChecked) add('review', f[0], text(f));
  if (!r.pageIssues.mismatches.length && !r.pageIssues.mixedSize.length) add('pass', 'size-ok', t('كل الصفحات مطابقة للمقاس المُدخل: ', 'Every page matches the entered dimensions: ') + Math.round(r.expected.width * 1000) / 1000 + ' × ' + Math.round(r.expected.height * 1000) / 1000 + t(' بوصة', ' in'));
  if (!r.fonts.unembedded.length) add('pass', 'fonts-ok', r.fonts.total ? t('كل الخطوط مضمنة', 'All fonts are embedded') : t('لا توجد خطوط في الملف', 'The file uses no fonts'));
  if (r.images.minPpi != null && r.images.minPpi >= 299.5) add('pass', 'dpi-ok', t('دقة الصور كافية، وأقلها ', 'Image resolution is high enough, lowest ') + Math.round(r.images.minPpi) + ' DPI');
  if ((!r.printProfile || r.printProfile.status === 'listed') && combo.available && r.pages >= combo.min && r.pages <= combo.max) add('pass', 'pages-ok', t('عدد الصفحات مسموح: ', 'Page count is allowed: ') + r.pages + ' (' + combo.min + '–' + combo.max + ')');
  return cards;
}
export function renderReport(target, cards, numbers, ar = false) {
  const t = (a, b) => ar ? a : b, el = (n, text, cls) => { const e = document.createElement(n); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const n = cards.filter(c => c.level === 'fail').length, list = el('ul', '', 'findings'), tag = { fail: t('صحّح هذا', 'Fix this'), review: t('راجع بنفسك', 'Check by eye'), pass: t('سليم', 'Good') };
  for (const c of cards) { const li = el('li', '', c.level); li.dataset.code = c.code; li.append(el('span', tag[c.level], 'tag'), el('strong', c.title)); if (c.detail) li.append(el('p', c.detail)); list.append(li); }
  const more = el('details'), ul = el('ul'); more.append(el('summary', t('كل الأرقام', 'All the numbers')), ul); for (const line of numbers) ul.append(el('li', line));
  const heading = el('h2', t('النتيجة', 'Result')); heading.tabIndex = -1;
  target.replaceChildren(heading, el('p', n ? t('عدد ما يحتاج تصحيحًا: ' + n, n === 1 ? '1 thing to fix' : n + ' things to fix') : t('لا أخطاء في ما فحصناه. القرار النهائي لأمازون.', 'No errors in what we checked. Amazon makes the final decision.'), 'verdict'), list, more);
  heading.focus({ preventScroll: true }); heading.scrollIntoView({ block: 'start' });
}

export function renderPages(target, report, ar) {
  const rows = report.pageDetails;
  if (!rows.length) return;
  const t = (a, b) => ar ? a : b;
  const el = (tag, text = '') => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  const labels = {
    dimensions: t('مقاس غير مطابق', 'Wrong dimensions'),
    'mixed-size': t('المقاس مختلف عن أول صفحة', 'Size differs from page 1'),
    rotation: t('صفحة مدوّرة', 'Rotated page'),
    trimbox: t('راجع حدود القص TrimBox', 'Check TrimBox dimensions'),
    cropbox: t('راجع حدود العرض CropBox', 'Check CropBox dimensions'),
    gutter: t('قرب التجليد', 'Near binding'),
    'outer-margin': t('نص قريب من الحافة', 'Text near edge'),
    'out-of-page': t('محتوى يتجاوز الصفحة', 'Content outside page'),
    'blank-pages': t('صفحة قد تكون فارغة', 'Possibly blank'),
    'duplicate-pages': t('محتوى مشابه للصفحة', 'Content similar to page'),
    'thin-lines': t('خطوط رفيعة', 'Thin lines'),
    transparency: t('شفافية', 'Transparency'),
    dpi: t('دقة صورة منخفضة', 'Low image resolution'),
    'rotated-margins': t('راجع الهوامش يدويًا بسبب دوران الصفحة.', 'Check margins manually on this rotated page.'),
    'stream-decode': t('تعذرت قراءة جزء من الصفحة. راجعها بصريًا.', 'Part of the page could not be read. Inspect it visually.'),
    content: t('تعذّر فحص المحتوى. راجع الصفحة يدويًا.', 'Content analysis failed. Inspect the page manually.'),
  };
  const panel = el('section'), title = el('h3', t('تفاصيل الصفحات', 'Page details'));
  panel.dataset.pageReport = '';
  const modes = el('select'), picker = el('select'), detail = el('div');
  const previous = el('button', t('السابقة', 'Previous')), next = el('button', t('التالية', 'Next'));
  for (const b of [previous, next]) { b.type = 'button'; b.className = 'button plain'; }
  const filterLabel = el('label', t('عرض الصفحات', 'Show pages')), pageLabel = el('label', t('رقم صفحة PDF', 'PDF page number'));
  filterLabel.append(modes);
  pageLabel.append(picker);
  const groups = [
    [t('كل الصفحات', 'All pages'), rows],
    [t('أخطاء المقاس', 'Size errors'), rows.filter(r => r.errors.length)],
    [t('تحتاج مراجعة', 'Needs review'), rows.filter(r => r.warnings.length || r.notChecked.length)],
  ];
  for (const [i, [name, items]] of groups.entries()) {
    const option = el('option', name + ' (' + items.length + ')');
    option.value = String(i);
    option.disabled = !items.length;
    modes.append(option);
  }
  const size = r => Number(r.width.toFixed(3)) + ' × ' + Number(r.height.toFixed(3)) + t(' بوصة', ' in');
  function show() {
    const r = rows[Number(picker.value) - 1];
    if (!r) return;
    previous.disabled = picker.selectedIndex <= 0;
    next.disabled = picker.selectedIndex >= picker.options.length - 1;
    detail.dataset.page = r.page;
    detail.replaceChildren(el('h4', t('الصفحة ', 'Page ') + r.page),
      el('p', t('المقاس الفعلي ', 'Actual ') + size(r) + t(' — المطلوب ', ' — expected ') + size(report.expected)));
    if (r.rotation) detail.append(el('p', t('الدوران ', 'Rotation ') + r.rotation + '°'));
    if (r.minPpi !== null) detail.append(el('p', t('أقل دقة للصور ', 'Lowest image resolution ') + r.minPpi + ' PPI'));
    const list = el('ul');
    list.className = 'findings';
    for (const [codes, kind, tag] of [[r.errors, 'fail', t('صحّح هذا', 'Fix this')], [r.warnings, 'review', t('راجع بنفسك', 'Check by eye')], [r.notChecked, 'review', t('لم يُفحص', 'Not checked')]]) {
      for (const code of codes) {
        const item = el('li'), badge = el('span', tag);
        item.className = kind;
        item.dataset.issue = code;
        badge.className = 'tag';
        item.append(badge, el('strong', labels[code] + (code === 'duplicate-pages' ? ' ' + r.similarTo : '')));
        const advice = how[code]?.[ar ? 1 : 0];
        if (advice) item.append(el('p', advice));
        list.append(item);
      }
    }
    detail.append(list.childElementCount ? list : el('p', t('لم نرصد تنبيهًا خاصًا بهذه الصفحة. راجع نتائج الملف أيضًا.', 'No page-specific flags. Check the document findings too.')));
  }
  function populate() {
    const selected = picker.value;
    picker.replaceChildren(...groups[Number(modes.value)][1].map(r => {
      const option = el('option', String(r.page));
      option.value = String(r.page);
      option.selected = option.value === selected;
      return option;
    }));
    show();
  }
  modes.onchange = populate;
  picker.onchange = show;
  previous.onclick = () => { picker.selectedIndex--; show(); };
  next.onclick = () => { picker.selectedIndex++; show(); };
  if (groups[1][1].length) modes.value = '1';
  populate();
  const nav = el('div');
  nav.className = 'actions';
  nav.append(previous, next);
  panel.append(title, filterLabel, pageLabel, nav, detail);
  target.insertBefore(panel, target.querySelector('.findings'));
}
