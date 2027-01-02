import { coverSpec, hardcoverSpec, kindleSpec, HARD, checkCover, summary, BLEED, SAFE } from './cover-rules.676e2f5b6c.mjs';
import { walkPage } from './content-walk.3dc30e43dd.mjs';
import { analyzeInterior } from './preflight.4c53c25901.mjs';
const ar = document.documentElement.lang === 'ar', t = (a, b) => ar ? a : b, $ = s => document.querySelector(s);
const form = $('#cover-form'), canvas = $('#cover-canvas'), status = $('[data-status]'), findings = $('[data-findings]'), verdict = $('[data-verdict]'), actions = $('[data-report-actions]');
let current = null, run = 0, report = '';
const idleVerdict = verdict.textContent, idleStatus = status.textContent, copy = $('[data-copy]'), copyLabel = copy.textContent;
let fileStatus = idleStatus;
function resetReport() {
  report = '';
  copy.textContent = copyLabel;
  findings.replaceChildren();
  actions.hidden = true;
  verdict.textContent = idleVerdict;
  status.textContent = fileStatus;
}
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(Error('load')); }; document.head.append(s); });
const format = () => form.querySelector('[name=format]:checked').value;
function spec() {
  if (format() === 'kindle') return kindleSpec();
  if (format() === 'hardcover') { const v = k => Number(form[k].value), pages = v('pages'); return Number.isInteger(pages) && pages > 0 && v('hwidth') >= 8 && v('hwidth') <= 30 && v('hheight') >= 5 && v('hheight') <= 20 && v('hspine') >= 0 && v('hspine') < 3 ? hardcoverSpec({ width: v('hwidth'), height: v('hheight'), spine: v('hspine'), pages }) : null; }
  const [w, h] = form.trim.value.split('x').map(Number), pages = Number(form.pages.value);
  return Number.isInteger(pages) && pages > 0 && pages <= 2000 ? coverSpec({ w, h, paper: form.paper.value, pages }) : null;
}
const guideInput = form.elements.guideFile, opacity = form.elements.guideOpacity;
const guideStatus = $('[data-guide-status]'), clearGuide = $('[data-clear-guide]');
let guide = null, guideRun = 0;
function forgetGuide() {
  ++guideRun;
  guide = null;
  guideInput.value = '';
  guideStatus.textContent = '';
  clearGuide.hidden = true;
  opacity.value = '45';
}
async function openGuide(file) {
  if (file.size > 50 * 1024 * 1024) throw Error('size');
  if (/\.png$/i.test(file.name)) {
    const url = URL.createObjectURL(file), image = new Image();
    try {
      image.src = url;
      await image.decode();
      return { picture: image, w: image.naturalWidth, h: image.naturalHeight, pdf: false };
    } finally { URL.revokeObjectURL(url); }
  }
  if (!/\.pdf$/i.test(file.name)) throw Error('format');
  const pdfjs = await import(new URL('./pdf.min.mjs', import.meta.url).href);
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.mjs', import.meta.url).href;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
  try {
    const doc = await task.promise;
    if (doc.numPages !== 1) throw Error('pages');
    const page = await doc.getPage(1), size = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: 1600 / Math.max(size.width, size.height) });
    const picture = document.createElement('canvas');
    picture.width = Math.ceil(viewport.width);
    picture.height = Math.ceil(viewport.height);
    await page.render({ canvasContext: picture.getContext('2d'), viewport }).promise;
    return { picture, w: size.width / 72, h: size.height / 72, pdf: true };
  } finally { await task.destroy(); }
}
function dimensions(w, h) { return w.toFixed(3) + ' × ' + h.toFixed(3) + ' in'; }
function guideFits(w, h, physical) {
  // Local comparison tolerances only. PNG pixels do not establish a print size.
  return physical && guide.pdf
    ? Math.abs(w - guide.w) <= .01 && Math.abs(h - guide.h) <= .01
    : Math.abs((w / h) / (guide.w / guide.h) - 1) <= .002;
}
function updateGuide(s) {
  const fits = !!(guide && s && s.format !== 'kindle' && guideFits(s.width, s.height, true));
  $('[data-opacity]').hidden = !fits || !current?.picture;
  if (!guide) return;
  guideStatus.textContent = guide.name + ' · ' + (guide.pdf ? dimensions(guide.w, guide.h) : guide.w + ' × ' + guide.h + ' px') +
    (s ? (fits ? t(' — متوافق مع الإعدادات', ' — consistent with settings') : t(' — راجع إعدادات الكتاب. أُخفي القالب.', ' — check the book settings. Overlay hidden.')) : '');
}
function compareGuide(s, file) {
  const pdf = guide.pdf && file.kind === 'pdf';
  const w = file.kind === 'pdf' ? file.width : file.pxW, h = file.kind === 'pdf' ? file.height : file.pxH;
  const matches = guideFits(w, h, pdf), settings = guideFits(s.width, s.height, true);
  const value = (x, y) => pdf ? dimensions(x, y) : (x / y).toFixed(4) + ' : 1';
  return {
    code: 'template', level: matches && settings && pdf ? 'pass' : 'review',
    title: !matches ? t('الغلاف يختلف عن القالب', 'Cover differs from template')
      : !settings ? t('القالب يختلف عن إعدادات الكتاب', 'Template differs from book settings')
      : pdf ? t('أبعاد الغلاف تطابق القالب', 'Cover dimensions match the template')
      : t('النسب متطابقة فقط', 'Proportions match only'),
    now: value(w, h), need: value(guide.w, guide.h),
    how: (pdf ? t('هامش المقارنة 0.01 بوصة.', 'Comparison tolerance is 0.01 in.') : t('هامش النسبة 0.2٪. استخدم ملفي PDF لفحص المقاس.', 'Ratio tolerance is 0.2%. Use two PDFs to check print size.')) +
      t(' راجع الكعب والنص والباركود بصريًا.', ' Inspect the spine, text and barcode visually.'),
  };
}
guideInput.addEventListener('change', async () => {
  const file = guideInput.files[0];
  if (!file) return;
  const id = ++guideRun;
  guide = null;
  clearGuide.hidden = false;
  guideStatus.textContent = t('جارٍ فتح القالب…', 'Reading template…');
  update();
  try {
    const result = await openGuide(file);
    if (id !== guideRun) return;
    guide = { ...result, name: file.name };
    update();
  } catch {
    if (id !== guideRun) return;
    forgetGuide();
    guideStatus.textContent = t('تعذّر فتح القالب. اختر PNG أو PDF غير محمي من صفحة واحدة حتى 50 ميجابايت.', 'Cannot open template. Choose a PNG or an unprotected one-page PDF up to 50 MB.');
    update();
  }
});
clearGuide.addEventListener('click', () => { forgetGuide(); update(); });
opacity.addEventListener('input', () => { const s = spec(); if (s) draw(s); });
function draw(s) {
  if (s.format === 'kindle') { const x = canvas.getContext('2d'), p = current?.picture; canvas.width = 500; canvas.height = 800; x.fillStyle = p ? '#ddd3ee' : '#fff'; x.fillRect(0, 0, 500, 800); if (p) { const f = Math.min(500 / p.width, 800 / p.height); x.drawImage(p, (500 - p.width * f) / 2, (800 - p.height * f) / 2, p.width * f, p.height * f); } return; }
  const hard = s.format === 'hardcover';
  const ctx = canvas.getContext('2d'), k = 900 / s.width, H = Math.round(s.height * k); canvas.width = 900; canvas.height = H;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 900, H);
  // The artwork is fitted whole, never stretched, so a wrong shape is visible.
  if (current?.picture) { const p = current.picture, f = Math.min(900 / p.width, H / p.height), w = p.width * f, h = p.height * f; ctx.fillStyle = '#ddd3ee'; ctx.fillRect(0, 0, 900, H); ctx.drawImage(p, (900 - w) / 2, (H - h) / 2, w, h); }
  if (guide && current?.picture && guideFits(s.width, s.height, true)) {
    const scale = Math.min(900 / guide.w, H / guide.h);
    const w = guide.w * scale, h = guide.h * scale;
    ctx.save();
    ctx.globalAlpha = Number(opacity.value) / 100;
    ctx.drawImage(guide.picture, (900 - w) / 2, (H - h) / 2, w, h);
    ctx.restore();
  }
  const back = (hard ? (s.width - s.spine) / 2 : BLEED + s.w) * k, fold = back + s.spine * k, line = (c, w, dash, f) => { for (const [col, lw] of [['rgba(255,255,255,.75)', w + 2], [c, w]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash); ctx.beginPath(); f(); ctx.stroke(); } };
  ctx.fillStyle = 'rgba(34,184,230,.55)'; if (hard) { if (s.spine) ctx.fillRect(back - (HARD.hinge + .25 + 2) * k, H - (.76 + 1.2) * k, 2 * k, 1.2 * k); } else ctx.fillRect(back - 2.25 * k, H - (BLEED + .25 + 1.2) * k, 2 * k, 1.2 * k);
  const box = d => ctx.rect(d * k, d * k, 900 - 2 * d * k, H - 2 * d * k);
  line('#e0006c', 2.5, [], () => box(hard ? HARD.wrap : BLEED)); line('#0a8f4d', 2.5, [10, 7], () => box(hard ? HARD.safe : SAFE));
  if (!hard || s.spine) line('#e08600', 2.5, [], () => { for (const x of hard ? [back - HARD.hinge * k, back, fold, fold + HARD.hinge * k] : [back, fold]) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } });
}
const tag = { fail: t('صحّح هذا', 'Fix this'), review: t('راجع بنفسك', 'Check by eye'), pass: t('سليم', 'Good') };
function update(announce = false) {
  resetReport();
  const f = format(), s = spec(); for (const e of form.querySelectorAll('[data-for]')) e.hidden = !e.dataset.for.split(' ').includes(f); $('.legend').hidden = f === 'kindle'; $('.k-trim').textContent = f === 'hardcover' ? t('حد اللوح، وما بعده يلتف', 'Board edge, the rest folds in') : t('خط القص', 'Cut line'); $('.k-fold').textContent = f === 'hardcover' ? t('الكعب والمفصل', 'Spine and hinge') : t('طية الكعب', 'Spine folds'); canvas.parentElement.classList.toggle('tall', f === 'kindle');
  updateGuide(s);
  if (!s) { canvas.width = canvas.width; $('[data-need-size]').textContent = $('[data-need-px]').textContent = $('[data-need-spine]').textContent = ''; verdict.textContent = t('أكمل بيانات الكتاب لعرض النتيجة.', 'Complete the book details to see a result.'); status.textContent = f === 'hardcover' ? t('اكتب العرض والارتفاع من حاسبة KDP وعدد صفحات صحيحًا.', 'Enter the width and height from KDP’s calculator and a whole number of pages.') : t('اكتب عدد صفحات صحيحًا.', 'Enter a whole number of pages.'); return; }
  if (f === 'kindle') { $('[data-need-size]').textContent = '1600 × 2560 px'; $('[data-need-px]').textContent = 'JPEG, 1.6 : 1'; $('[data-need-spine]').textContent = t('الحد الأدنى 625 × 1000 بكسل', 'Minimum 625 × 1000 pixels'); } else {
  $('[data-need-size]').textContent = s.width.toFixed(3) + ' × ' + s.height.toFixed(3) + ' in';
  $('[data-need-px]').textContent = Math.ceil(s.width * 300) + ' × ' + Math.ceil(s.height * 300) + ' px, 300 DPI';
  $('[data-need-spine]').textContent = t('عرض الكعب ', 'Spine width ') + s.spine.toFixed(3) + t(' بوصة', ' in'); if (f === 'hardcover' && !s.spine) $('[data-need-spine]').textContent = ''; }
  draw(s);
  if (!current) return;
  const list = checkCover(s, current.file, ar);
  if (guide && f !== 'kindle') list.push(compareGuide(s, current.file));
  list.sort((a, b) => 'frp'.indexOf(a.level[0]) - 'frp'.indexOf(b.level[0]));
  const n = summary(list);
  verdict.textContent = n.fail ? t('عدد ما يحتاج تصحيحًا: ' + n.fail, n.fail === 1 ? '1 thing to fix' : n.fail + ' things to fix') : t('لا أخطاء في ما فحصناه. راجع النقاط التالية بنفسك، والقرار النهائي لأمازون.', 'No errors in what we checked. Look at the points below yourself. Amazon makes the final decision.');
  findings.replaceChildren(...list.map(f => {
    const li = document.createElement('li'), el = (n, x, c) => { const e = document.createElement(n); e.textContent = x; if (c) e.className = c; return e; };
    li.className = f.level; li.dataset.code = f.code; li.append(el('span', tag[f.level], 'tag'), el('strong', f.title)); if (f.how) li.append(el('p', f.how));
    if (f.now || f.need) { const dl = document.createElement('dl'); for (const [k, v] of [[t('ملفك الآن', 'Your file'), f.now], [t('المطلوب', 'Needed'), f.need]]) if (v) { const d = document.createElement('div'), dd = el('dd', v); dd.dir = 'auto'; d.append(el('dt', k), dd); dl.append(d); } li.append(dl); }
    return li;
  }));
  report = [current.name, $('[data-need-size]').textContent, verdict.textContent, ...list.filter(f => f.level !== 'pass').map(f => '- ' + tag[f.level] + ': ' + f.title + (f.now ? ' (' + f.now + (f.need ? ' / ' + f.need : '') + ')' : '') + (f.how ? '. ' + f.how : ''))].join('\n');
  actions.hidden = false; status.textContent = current.warning || current.name;
  if (announce) { $('#report-title').focus({ preventScroll: true }); if (matchMedia('(max-width:60rem)').matches) $('#report-title').scrollIntoView(); }
}
// A nearly white outer edge next to a darker background usually means missing bleed.
function whiteEdges(img) {
  const c = document.createElement('canvas'), W = c.width = 240, H = c.height = Math.max(40, Math.round(240 * img.height / img.width)), x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(img, 0, 0, W, H);
  const mean = (a, b, w, h) => { const d = x.getImageData(a, b, w, h).data; let s = 0, m = 255; for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; s += v; if (v < m) m = v; } return { v: s / (d.length / 4), m }; };
  const side = (o, i, n) => o.m > 246 && i.v < 225 ? n : null;
  return [side(mean(0, 0, 1, H), mean(6, 0, 2, H), t('اليسار', 'left')), side(mean(W - 1, 0, 1, H), mean(W - 8, 0, 2, H), t('اليمين', 'right')), side(mean(0, 0, W, 1), mean(0, 6, W, 2), t('الأعلى', 'top')), side(mean(0, H - 1, W, 1), mean(0, H - 8, W, 2), t('الأسفل', 'bottom'))].filter(Boolean);
}
async function readImage(file) {
  const url = URL.createObjectURL(file);
  try { const img = new Image(); img.src = url; await img.decode(); return { name: file.name, picture: img, file: { kind: 'image', pxW: img.naturalWidth, pxH: img.naturalHeight, type: file.type, bytes: file.size, whiteEdges: whiteEdges(img) } }; }
  finally { URL.revokeObjectURL(url); }
}
async function readPdf(file) {
  if (file.size > 200 * 1048576) throw Object.assign(Error(), { say: t('الملف أكبر من أن يُقرأ في المتصفح. جرّب نسخة أقل من 200 MB.', 'This file is too large to read in a browser. Try a version under 200 MB.') });
  if (!window.PDFLib) await script(new URL('./pdf-lib-1.17.1.min.js', import.meta.url).href);
  const bytes = await file.arrayBuffer(); let doc;
  try { doc = await window.PDFLib.PDFDocument.load(bytes); }
  catch (e) { throw Object.assign(Error(), { say: /encrypt/i.test(e.message) ? t('الملف محمي بكلمة مرور. صدّره دون حماية ثم أعد الفحص.', 'This PDF is protected. Export it without a password, then check again.') : t('تعذر قراءة ملف PDF. أعد تصديره من برنامج التصميم.', 'This PDF could not be read. Export it again from your design app.') }); }
  const page = doc.getPage(0), { width, height } = page.getSize(), walk = walkPage(window.PDFLib, doc, page), info = analyzeInterior(window.PDFLib, doc, { width: width / 72, height: height / 72 });
  const ppi = walk.images.map(i => Math.min(i.srcW * 72 / i.sx, i.srcH * 72 / i.sy));
  const out = { name: file.name, picture: null, file: { kind: 'pdf', pages: doc.getPageCount(), width: width / 72, height: height / 72, rotated: page.getRotation().angle % 360 !== 0, fonts: [...new Set(info.fonts.unembedded)].map(f => f.replace(/^[A-Z]{6}\+/, '')), minPpi: ppi.length ? Math.min(...ppi) : null, transparency: walk.transparency, bytes: file.size } };
  try {
    const pdfjs = await import(new URL('./pdf.min.mjs', import.meta.url).href); pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.mjs', import.meta.url).href;
    const task = pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)), isEvalSupported: false }), pdf = await task.promise, pg = await pdf.getPage(1), base = pg.getViewport({ scale: 1 }), view = pg.getViewport({ scale: 1400 / base.width }), c = document.createElement('canvas');
    c.width = Math.round(view.width); c.height = Math.round(view.height); await pg.render({ canvasContext: c.getContext('2d'), canvas: c, viewport: view }).promise; out.picture = c; task.destroy();
  } catch { out.warning = t('الأرقام صحيحة، لكن تعذر رسم المعاينة في هذا المتصفح.', 'The measurements are ready, but this browser could not draw the preview.'); }
  return out;
}
async function load(file) {
  if (!file) return; const id = ++run, pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  current = null;
  fileStatus = t('جار قراءة الملف', 'Reading the file');
  update();
  if (/^image\/tiff?$/i.test(file.type) || /\.tiff?$/i.test(file.name)) { status.textContent = fileStatus = t('المتصفح لا يعرض ملفات TIFF. احفظ نسخة JPEG وافحصها.', 'Browsers cannot open TIFF files. Save a JPEG copy and check that.'); return; }
  if (!pdf && !/^image\/(png|jpeg|webp)$/.test(file.type)) { status.textContent = fileStatus = t('اختر ملف PDF أو PNG أو JPG أو WebP.', 'Choose a PDF, PNG, JPG or WebP file.'); return; }
  try { const next = await (pdf ? readPdf(file) : readImage(file)); if (id !== run) return; current = next; update(true); window.trackKdpCheck?.('cover'); }
  catch (e) { if (id === run) { current = null; update(); status.textContent = fileStatus = e.say || t('تعذر فتح الملف. أعد تصديره وحاول مرة أخرى.', 'The file could not be opened. Export it again and retry.'); } }
}
// A made-up cover with no bleed and too few pixels, to show what a report looks like.
function sample() {
  const c = document.createElement('canvas'); c.width = 2200; c.height = Math.round(2200 * 9 / 12.27024); const x = c.getContext('2d'), H = c.height;
  x.fillStyle = '#ffd60a'; x.fillRect(0, 0, 1076, H); x.fillStyle = '#c4005f'; x.fillRect(1076, 0, 48, H); x.fillStyle = '#fffdf2'; x.fillRect(1124, 0, 1076, H);
  x.globalCompositeOperation = 'multiply'; for (const [col, cx, cy] of [['#22b8e6', 1520, 930], ['#ff3d94', 1790, 930], ['#ffd60a', 1655, 1150]]) { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, 290, 0, 7); x.fill(); }
  x.globalCompositeOperation = 'source-over'; x.fillStyle = '#2b1055'; x.font = '800 120px Bricolage, sans-serif'; x.textAlign = 'center'; x.fillText('Three Circles', 1660, 320); x.font = '700 52px Atkinson, sans-serif'; x.fillText('A sample cover', 1660, 410); x.textAlign = 'left'; x.fillText('The back cover goes here.', 130, 320); x.fillText('This line sits under the barcode.', 130, H - 160);
  // Keep the reader's format and dimensions. The example replaces only the file.
  form.file.value = '';
  run++; current = { name: 'sample-cover.png', picture: c, file: { kind: 'image', type: 'image/png', pxW: c.width, pxH: c.height, bytes: 2e5, whiteEdges: [] } }; update(true);
}
form.addEventListener('submit', e => e.preventDefault());
for (const r of form.querySelectorAll('[name=format]')) r.addEventListener('change', () => { forgetGuide(); update(); });
for (const k of ['trim', 'paper', 'pages', 'hwidth', 'hheight', 'hspine']) form[k].addEventListener('input', () => update());
form.file.addEventListener('change', e => load(e.target.files[0]));
$('[data-sample]').addEventListener('click', sample);
copy.addEventListener('click', async () => { const snapshot = report; if (!snapshot) return; try { await navigator.clipboard.writeText(snapshot); if (snapshot === report) copy.textContent = t('نُسخت النتيجة', 'Result copied'); } catch { if (snapshot === report) status.textContent = t('لم يسمح المتصفح بالنسخ.', 'The browser did not allow copying.'); } });
const drop = $('[data-drop]');
for (const [ev, on] of [['dragover', true], ['dragleave', false], ['drop', false]]) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.toggle('over', on); if (ev === 'drop') load(e.dataTransfer.files[0]); });
update();
