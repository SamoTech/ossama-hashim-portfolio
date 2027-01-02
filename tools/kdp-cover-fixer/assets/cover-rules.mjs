// Pure cover rules: measure a file against a KDP paperback, hardcover or Kindle cover. Nothing here
// changes the artwork. Numbers come from the KDP pages listed in SOURCES.
import { registry } from '../../academy/trim-registry.mjs';
import { comboBounds } from '../../academy/ink-paper-registry.mjs';
export const BLEED = .125, SAFE = .25, SPINE_GAP = .0625, MIN_DPI = 300;
export const TRIMS = registry.trims;
export const PAPERS = {
  white: { factor: .002252, ink: 'bw-white', en: 'Black ink, white paper', ar: 'حبر أسود، ورق أبيض' },
  cream: { factor: .0025, ink: 'bw-cream', en: 'Black ink, cream paper', ar: 'حبر أسود، ورق كريمي' },
  groundwood: { factor: .00235, ink: 'bw-groundwood', en: 'Black ink, groundwood paper', ar: 'حبر أسود، ورق groundwood' },
  standard_color: { factor: .002252, ink: 'standard-color', en: 'Standard color', ar: 'ألوان قياسية' },
  premium_color: { factor: .002347, ink: 'premium-color', en: 'Premium color', ar: 'ألوان فاخرة' },
};
export function coverSpec({ w, h, paper, pages }) {
  const p = PAPERS[paper], printed = pages + pages % 2; // KDP rounds odd counts up
  const spine = printed * p.factor, bounds = comboBounds(p.ink, 'paperback', w, h);
  return { w, h, paper, pages, printed, spine, width: 2 * w + spine + 2 * BLEED, height: h + 2 * BLEED, bounds, spineText: printed > 79, spineSafe: Math.max(0, spine - 2 * SPINE_GAP) };
}
// KDP does not publish the hardcover size formula, so the size comes from the
// author's own result in the official calculator.
export const HARD = { wrap: .51, safe: .635, hinge: .4, min: 75, max: 550 };
export const hardcoverSpec = ({ width, height, spine, pages }) => ({ format: 'hardcover', width, height, spine: spine || 0, pages, printed: pages + pages % 2, bounds: { available: true, min: HARD.min, max: HARD.max } });
export const KINDLE = { w: 1600, h: 2560, minW: 625, minH: 1000, max: 10000 };
export const kindleSpec = () => ({ format: 'kindle', width: KINDLE.w, height: KINDLE.h });
export function checkKindle(file, ar = false) {
  const t = (a, b) => ar ? a : b, out = [], unit = t(' بكسل', ' px'), size = (w, h) => w + ' × ' + h + unit, need = size(KINDLE.w, KINDLE.h);
  const add = (level, code, title, how = '', now = '', want = '') => out.push({ level, code, title, how, now, need: want });
  if (file.kind === 'pdf') { add('fail', 'format', t('غلاف Kindle صورة وليس PDF', 'A Kindle cover is an image, not a PDF'), t('صدّر الغلاف الأمامي وحده بصيغة JPEG.', 'Export the front cover on its own as a JPEG.'), 'PDF', 'JPEG'); return out; }
  const { pxW: w, pxH: h } = file, now = size(w, h), ratio = h / w;
  if (w > KINDLE.max || h > KINDLE.max) add('fail', 'too-large', t('الصورة أكبر من الحد المسموح', 'The image is larger than KDP allows'), t('صدّرها بحيث لا يزيد أي جانب على 10000 بكسل.', 'Export it with no side above 10,000 pixels.'), now, need);
  else if (h < KINDLE.minH || w < KINDLE.minW) add('fail', 'too-small', t('الصورة أصغر من الحد الأدنى', 'The image is smaller than the minimum'), t('صدّر من التصميم الأصلي. تكبير الصورة لا يضيف تفاصيل.', 'Export again from the original design. Enlarging the image adds no detail.'), now, need);
  else if (h < KINDLE.h || w < KINDLE.w) add('review', 'below-ideal', t('أحد أبعاد الصورة على الأقل أقل من المقاس المثالي', 'At least one dimension is below the ideal size'), t('إذا كان التصميم الأصلي أكبر فصدّر نسخة بالمقاس المثالي.', 'If your original design is larger, export it at the ideal size.'), now, need);
  else add('pass', 'size', t('عدد البكسل كافٍ', 'The image has enough pixels'), '', now, need);
  if (Math.abs(ratio - 1.6) <= .01) add('pass', 'ratio', t('نسبة الأبعاد مثالية', 'The proportions are ideal'), '', ratio.toFixed(2) + ' : 1', '1.60 : 1');
  else add('review', 'ratio', ratio < 1 ? t('الصورة أعرض من ارتفاعها', 'The image is wider than it is tall') : t('نسبة الأبعاد مختلفة عن المثالية', 'The proportions differ from the ideal'), ratio < 1 ? t('يبدو أنه غلاف كامل للطباعة. استخدم الغلاف الأمامي وحده.', 'This looks like a full print cover. Use the front cover on its own.') : t('المثالي أن يكون الارتفاع 1.6 من العرض. راجع شكله في المعاينة.', 'KDP’s ideal is a height 1.6 times the width. Look at how it appears in the previewer.'), ratio.toFixed(2) + ' : 1', '1.60 : 1');
  if (file.bytes >= 50 * 1048576) add('fail', 'weight', t('حجم الملف 50 MB أو أكثر', 'The file is 50 MB or larger'), t('احفظها بصيغة JPEG بجودة عالية.', 'Save it as a high-quality JPEG.'));
  if (/jpe?g/.test(file.type)) add('pass', 'format', t('الصيغة JPEG مقبولة', 'JPEG is accepted'));
  else if (/png/.test(file.type)) add('review', 'format', t('الأفضل استخدام JPEG', 'JPEG is the safer choice'), t('تذكر إحدى صفحات KDP صيغة PNG، وتكتفي أخرى بصيغتي JPEG وTIFF.', 'One KDP page accepts PNG, while another lists only JPEG and TIFF.'));
  else add('fail', 'format', t('صيغة الصورة غير مقبولة', 'This image format is not accepted'), t('احفظ الغلاف بصيغة JPEG.', 'Save the cover as a JPEG.'), '', 'JPEG');
  add('review', 'thumbnail', t('اقرأ العنوان بحجم صغير', 'Read the title at a small size'), t('صغّر الصورة إلى عرض إصبعين. إذا لم تقرأ العنوان فكبّره.', 'Shrink the image to about two fingers wide. If you cannot read the title, make it larger.'));
  return out;
}
const off = (a, b) => Math.abs(a / b - 1);
// An image has pixels but no physical size, so compare its shape with the
// shapes people usually export and pick the closest one.
export function classifyShape(spec, pxW, pxH) {
  if (spec.format === 'hardcover') return off(pxW / pxH, spec.width / spec.height) <= .0035 ? 'wrap' : 'other';
  const shapes = { wrap: [spec.width, spec.height], noBleed: [spec.width - 2 * BLEED, spec.h], front: [spec.w, spec.h], frontBleed: [spec.w + BLEED, spec.height] };
  const exact = Object.entries(shapes).find(([, [w, h]]) => [300, 600].some(d => Math.abs(pxW - w * d) <= 3 && Math.abs(pxH - h * d) <= 3));
  if (exact) return exact[0];
  const [best, size] = Object.entries(shapes).sort((a, b) => off(pxW / pxH, a[1][0] / a[1][1]) - off(pxW / pxH, b[1][0] / b[1][1]))[0];
  return off(pxW / pxH, size[0] / size[1]) <= .0035 ? best : 'other';
}
export function checkCover(spec, file, ar = false) {
  if (spec.format === 'kindle') return checkKindle(file, ar);
  const hard = spec.format === 'hardcover';
  const t = (a, b) => ar ? a : b, out = [], i3 = v => v.toFixed(3) + (ar ? ' بوصة' : ' in');
  const size = (w, h) => i3(w) + ' × ' + i3(h), px = (w, h) => Math.ceil(w * MIN_DPI) + ' × ' + Math.ceil(h * MIN_DPI) + (ar ? ' بكسل' : ' px');
  const add = (level, code, title, how = '', now = '', need = '') => out.push({ level, code, title, how, now, need });
  const b = spec.bounds, needPx = px(spec.width, spec.height);
  if (!b.available) add('fail', 'paper', t('هذا الورق غير متاح للمقاس المختار', 'This paper is not offered for this trim size'), t('اختر ورقًا آخر أو مقاسًا آخر في KDP ثم أعد الفحص.', 'Choose another paper or trim size in KDP, then check again.'));
  else if (spec.paper === 'premium_color' && spec.w === 8.27 && spec.h === 11.69 && spec.pages > 590 && spec.pages <= 780)
    add('review', 'pages', t('تحقق من سوق النشر لمقاس A4', 'Check the A4 marketplace'), t('الحد الأقصى للألوان الفاخرة 590 صفحة على Amazon.com و780 على Amazon.co.jp. تحقق من السوق قبل الرفع.', 'Premium color allows up to 590 pages on Amazon.com and 780 on Amazon.co.jp. Check your marketplace before uploading.'), String(spec.pages), 'Amazon.com 590 / Amazon.co.jp 780');
  else if (spec.pages < b.min || spec.pages > b.max) add('fail', 'pages', t('عدد الصفحات خارج المسموح', 'Page count is outside the allowed range'), t('غيّر نوع الورق أو المقاس أو عدد الصفحات.', 'Change the paper, the trim size or the number of pages.'), String(spec.pages), b.min + '–' + b.max);
  else add('pass', 'pages', t('عدد الصفحات مناسب لهذا الورق والمقاس', 'Page count fits this paper and trim size'), '', String(spec.pages), b.min + '–' + b.max);
  if (spec.pages % 2) add('review', 'odd', t('عدد الصفحات فردي', 'The page count is odd'), t('يكمل KDP العدد إلى رقم زوجي، والكعب هنا محسوب على ' + spec.printed + ' صفحة.', 'KDP rounds up to an even number, so the spine here is calculated for ' + spec.printed + ' pages.'));
  if (spec.paper === 'standard_color') add('review', 'standard-color', t('قارن عرض الكعب بالقالب الرسمي', 'Compare this spine with the official template'), t('صفحتان في KDP تذكران معاملين مختلفين للألوان القياسية: 0.002252 و0.002347 بوصة للصفحة. نستخدم الأول، والقالب الرسمي هو المرجع.', 'Two KDP pages give different standard color factors: 0.002252 and 0.002347 in per page. This check uses the first. The official template decides.'));
  if (file.kind === 'pdf') {
    if (file.pages !== 1) add('fail', 'one-page', t('ملف الغلاف يجب أن يكون صفحة واحدة', 'A cover file must be a single page'), t('صدّر الخلف والكعب والأمام كصفحة واحدة متصلة.', 'Export the back, spine and front as one continuous page.'), String(file.pages), '1');
    const dw = file.width - spec.width, dh = file.height - spec.height;
    if (Math.abs(dw) <= .01 && Math.abs(dh) <= .01) add('pass', 'size', t('مقاس الغلاف صحيح', 'Cover size is correct'), '', size(file.width, file.height), size(spec.width, spec.height));
    else {
      const noBleed = !hard && Math.abs(dw + 2 * BLEED) <= .01 && Math.abs(dh + 2 * BLEED) <= .01, front = !hard && file.width < spec.w + .3;
      const change = (d, more, less) => Math.abs(d) <= .01 ? '' : (d < 0 ? more : less) + ' ' + i3(Math.abs(d));
      add('fail', noBleed ? 'bleed' : front ? 'front-only' : 'size',
        noBleed ? t('الغلاف بلا نزف', 'The cover has no bleed') : front ? t('هذا الملف غلاف أمامي فقط', 'This file is only the front cover') : t('مقاس الغلاف غير صحيح', 'Cover size is wrong'),
        noBleed ? t('كبّر مساحة العمل 0.125 بوصة من كل جانب ومد الخلفية حتى الحافة الجديدة. اترك النص في مكانه.', 'Enlarge the canvas by 0.125 in on every side and extend the background to the new edge. Leave the text where it is.')
        : front ? t('أنشئ ملفًا واحدًا يضم الخلف والكعب والأمام بالمقاس المطلوب.', 'Build one file that holds the back, spine and front at the required size.')
        : t('في برنامج التصميم: ', 'In your design app: ') + [change(dw, t('زد العرض', 'make the width larger by'), t('قلل العرض', 'make the width smaller by')), change(dh, t('زد الارتفاع', 'make the height larger by'), t('قلل الارتفاع', 'make the height smaller by'))].filter(Boolean).join(t('، و', ', and ')) + t('. غيّر مساحة العمل نفسها ولا تمط التصميم.', '. Resize the canvas, do not stretch the artwork.'),
        size(file.width, file.height), size(spec.width, spec.height));
    }
    if (file.rotated) add('fail', 'rotation', t('صفحة PDF مدارة', 'The PDF page is rotated'), t('صدّر الملف دون دوران.', 'Export it again without rotation.'));
    if (file.fonts.length) add('fail', 'fonts', t('خطوط غير مضمنة في الملف', 'Some fonts are not embedded'), t('فعّل تضمين الخطوط عند التصدير، أو حوّل النص إلى أشكال.', 'Turn on font embedding when exporting, or convert the text to outlines.'), file.fonts.slice(0, 5).join(ar ? '، ' : ', '), t('كل الخطوط مضمنة', 'All fonts embedded'));
    else add('pass', 'fonts', t('لا توجد خطوط ناقصة', 'No missing fonts'));
    if (file.minPpi === null) add('review', 'dpi', t('لا توجد صور لقياس دقتها', 'No images to measure'), t('هذا طبيعي لغلاف مكوّن من رسوم متجهة فقط.', 'That is normal for a cover made only of vector shapes.'));
    else if (file.minPpi < 299.5) add('fail', 'dpi', t('توجد صورة دقتها أقل من 300 DPI', 'An image is below 300 DPI'), t('استبدلها بنسخة أكبر من المصدر أو ضعها بمساحة أصغر. تكبير الصورة لا يعيد التفاصيل.', 'Replace it with a larger original or place it smaller. Upscaling does not bring detail back.'), Math.round(file.minPpi) + ' DPI', '300 DPI');
    else add('pass', 'dpi', t('دقة الصور كافية', 'Image resolution is high enough'), '', Math.round(file.minPpi) + ' DPI', '300 DPI');
    if (file.transparency) add('review', 'flatten', t('الملف يستخدم الشفافية', 'The file uses transparency'), t('يطلب KDP طبقات مدمجة. اختر Flatten عند التصدير.', 'KDP asks for flattened layers. Choose a flattened export.'));
  } else {
    const shape = classifyShape(spec, file.pxW, file.pxH), now = file.pxW + ' × ' + file.pxH + (ar ? ' بكسل' : ' px');
    if (shape === 'wrap') add('pass', 'size', hard ? t('الشكل مطابق للمقاس الذي أدخلته', 'The shape matches the size you entered') : t('الشكل مطابق لغلاف كامل مع النزف', 'The shape matches a full cover with bleed'), '', now, needPx);
    else if (shape === 'noBleed') add('fail', 'bleed', t('الغلاف بلا نزف', 'The cover has no bleed'), t('كبّر مساحة العمل 0.125 بوصة من كل جانب ومد الخلفية حتى الحافة الجديدة. اترك النص في مكانه.', 'Enlarge the canvas by 0.125 in on every side and extend the background to the new edge. Leave the text where it is.'), now, needPx);
    else if (shape === 'front' || shape === 'frontBleed') add('fail', 'front-only', t('هذه الصورة غلاف أمامي فقط', 'This image is only the front cover'), t('أنشئ ملفًا واحدًا يضم الخلف والكعب والأمام بالمقاس المطلوب.', 'Build one file that holds the back, spine and front at the required size.'), now, needPx);
    else { const wide = file.pxW / file.pxH * spec.height, d = wide - spec.width; add('fail', 'size', t('نسبة أبعاد الغلاف غير صحيحة', 'The cover has the wrong proportions'), t('عند الارتفاع المطلوب، عرض ملفك ' + i3(wide) + '، يعني ' + (d < 0 ? 'أقل' : 'أكبر') + ' من المطلوب بـ ' + i3(Math.abs(d)) + '. راجع عدد الصفحات ونوع الورق، ثم عدّل مساحة العمل دون مط.', 'At the required height your file is ' + i3(wide) + ' wide, which is ' + i3(Math.abs(d)) + ' too ' + (d < 0 ? 'narrow' : 'wide') + '. Confirm the page count and paper, then resize the canvas without stretching the artwork.'), now, needPx); }
    if (shape !== 'front' && shape !== 'frontBleed') {
      const nb = shape === 'noBleed' ? 2 * BLEED : 0, dpi = Math.min(file.pxW / (spec.width - nb), file.pxH / (spec.height - nb));
      if (dpi < 299.5) add('fail', 'dpi', t('دقة الصورة أقل من 300 DPI', 'The image is below 300 DPI'), t('صدّر من التصميم الأصلي بعدد البكسل المطلوب. تغيير رقم DPI أو تكبير الصورة لا يضيف تفاصيل.', 'Export from the original design at the required pixel size. Changing the DPI number or upscaling adds no detail.'), Math.round(dpi) + ' DPI', '300 DPI');
      else add('pass', 'dpi', t('دقة الصورة كافية', 'Image resolution is high enough'), '', Math.round(dpi) + ' DPI', '300 DPI');
    }
    if (file.whiteEdges?.length) add('review', 'white-edge', t('توجد حافة بيضاء حول التصميم', 'There is a white strip at the edge'), t('إن لم تكن مقصودة فمد الخلفية حتى آخر الملف من جهة: ', 'If that is not intended, extend the background to the very edge on the: ') + file.whiteEdges.join(ar ? '، ' : ', '));
    add('review', 'format', t('يستقبل KDP الغلاف الجاهز بصيغة PDF', 'KDP takes a finished cover as a PDF'), t('بعد التعديل صدّر PDF للطباعة وافحصه هنا أيضًا، لأن PDF يحمل مقاسًا حقيقيًا.', 'After your edits, export a print PDF from your design app and check that here too. A PDF carries a real physical size.'));
  }
  if (file.bytes > 650 * 1048576) add('fail', 'weight', t('حجم الملف أكبر من 650 MB', 'The file is larger than 650 MB'), t('قلل دقة الصور إلى 300 DPI عند التصدير.', 'Downsample images to 300 DPI when exporting.'));
  else if (file.bytes > 40 * 1048576) add('review', 'weight', t('حجم الملف أكبر من 40 MB', 'The file is larger than 40 MB'), t('ينصح KDP بحجم 40 MB أو أقل لرفع أسهل.', 'KDP recommends 40 MB or less for a smoother upload.'));
  if (hard) {
    add('review', 'wrap', t('راجع الجزء الملتف حول الكرتون', 'Look at the part that wraps round the board'), t('آخر 0.51 بوصة من كل جانب تلتف إلى الداخل. يجب أن تمتد الخلفية إليها ويبتعد النص 0.635 بوصة على الأقل عن حافة الملف.', 'The outer 0.51 in on each side folds inside. The background must reach it, and text must stay at least 0.635 in from the file edge.'));
    add('review', 'hinge', t('راجع المفصل بجوار الكعب', 'Look at the hinge beside the spine'), t('أبقِ النص والعناصر المهمة خارج 0.4 بوصة على جانبي الكعب.', 'Keep text and important art out of the 0.4 in on each side of the spine.'));
    add('review', 'barcode', t('اترك مكانًا للباركود', 'Leave room for the barcode'), t('مساحته 2 × 1.2 بوصة في الغلاف الخلفي، على بعد 0.76 بوصة على الأقل من الأسفل و0.25 بوصة من المفصل.', 'It needs 2 × 1.2 in on the back cover, at least 0.76 in from the bottom and 0.25 in from the hinge.'));
    return out;
  }
  if (!spec.spineText) add('review', 'spine', t('الكتاب أرفع من أن يحمل نصًا على الكعب', 'This book is too thin for spine text'), t('نص الكعب مسموح لأكثر من 79 صفحة. تأكد أن الكعب فارغ.', 'Spine text needs more than 79 pages. Make sure the spine is empty.'), spec.printed + t(' صفحة', ' pages'), t('80 أو أكثر', '80 or more'));
  else add('review', 'spine', t('راجع نص الكعب بنفسك', 'Look at the spine text yourself'), t('يجب أن يبقى داخل ' + i3(spec.spineSafe) + ' في وسط الكعب، بمسافة 0.0625 بوصة من كل طية.', 'Keep it inside the middle ' + i3(spec.spineSafe) + ', with 0.0625 in clear of each fold. The whole spine is ' + i3(spec.spine) + '.'), '', i3(spec.spineSafe));
  add('review', 'safe', t('راجع منطقة الأمان والباركود بنفسك', 'Look at the safe area and barcode yourself'), t('العناوين والشعارات داخل الخط المتقطع، ومكان الباركود أسفل الغلاف الخلفي يبقى فارغًا.', 'Titles and logos belong inside the dashed line, and the barcode corner on the back cover should be empty.'));
  return out;
}
export const summary = list => ({ fail: list.filter(x => x.level === 'fail').length, review: list.filter(x => x.level === 'review').length, pass: list.filter(x => x.level === 'pass').length });
