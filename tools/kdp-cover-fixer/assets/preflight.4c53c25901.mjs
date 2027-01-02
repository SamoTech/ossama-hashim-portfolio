// Browser-local PDF preflight analysis. Receives the PDFLib namespace so it
// runs both against the browser UMD global and in Node-based tests.
import { walkPage } from './content-walk.3dc30e43dd.mjs';
function readBox(node, name) {
  try { const b = node[name] && node[name](); if (!b) return null; const n = i => { const v = b.get ? b.get(i) : b[i]; return v && v.asNumber ? v.asNumber() : Number(v); }; return { x: n(0), y: n(1), w: n(2) - n(0), h: n(3) - n(1) }; } catch { return null; }
}
const round3 = v => Math.round(v * 1000) / 1000;
export function severityCounts(findings) { return { errors: findings.errors.length, warnings: findings.warnings.length, info: findings.info.length, notChecked: findings.notChecked.length }; }
export function analyzeInterior(PDFLib, doc, expected) {
  const { PDFName, PDFDict, PDFArray } = PDFLib;
  const out = { encrypted: false, pages: 0, expected, pageIssues: { mismatches: [], rotated: [], mixedSize: [], trimBox: [], cropBox: [] }, boxes: { trim: 0, bleed: 0, art: 0 }, fonts: { total: 0, embedded: 0, unembedded: [], standard: [], type3: 0 }, images: { count: 0, native: [] }, findings: { errors: [], warnings: [], info: [], notChecked: [] } };
  const F = out.findings;
  if (doc.isEncrypted) throw new Error('Encrypted PDF cannot be analyzed safely');
  const pages = doc.getPages();
  out.pages = pages.length;
  out.pageDetails = [];
  if (pages.length < 24 || pages.length > 828) F.errors.push(['page-count', 'Paperback interiors must be 24 to 828 pages; this file has ' + pages.length + '.', 'الكتب الورقية من 24 إلى 828 صفحة؛ الملف فيه ' + pages.length + ' صفحة.']);
  const expW = expected.width * 72, expH = expected.height * 72;
  let first = null;
  for (const [i, p] of pages.entries()) {
    const media = readBox(p.node, 'MediaBox') || { w: p.getWidth(), h: p.getHeight() };
    out.pageDetails.push({
      page: i + 1, width: round3(media.w / 72), height: round3(media.h / 72),
      rotation: p.getRotation().angle % 360, minPpi: null, errors: [], warnings: [], notChecked: [],
    });
    if (!first) first = [media.w, media.h];
    else if (Math.abs(media.w - first[0]) > .72 || Math.abs(media.h - first[1]) > .72) out.pageIssues.mixedSize.push(i + 1);
    if (Math.abs(media.w - expW) > .72 || Math.abs(media.h - expH) > .72) out.pageIssues.mismatches.push(i + 1);
    if (p.getRotation().angle % 360 !== 0) out.pageIssues.rotated.push(i + 1);
    for (const name of ['TrimBox', 'CropBox', 'BleedBox', 'ArtBox']) {
      const b = readBox(p.node, name);
      if (!b) continue;
      if (name === 'TrimBox' || name === 'CropBox') { if (Math.abs(b.w - expW) > .72 || Math.abs(b.h - expH) > .72) out.pageIssues[name === 'TrimBox' ? 'trimBox' : 'cropBox'].push(i + 1); }
      if (name !== 'CropBox') out.boxes[name === 'TrimBox' ? 'trim' : name === 'BleedBox' ? 'bleed' : 'art']++;
    }
  }
  // Content position and composition. Text extents use the font's own glyph
  // widths; vertical extents are estimated from the font size.
  const content = { gutter: [], edge: [], outside: [], blank: [], duplicates: {}, thin: 0, transparency: false, colors: new Set(), checked: 0, walkError: false };
  const gutter = gutterInches(pages.length) * 72, edge = (expected.bleed ? .375 : .25) * 72, eps = .5, walks = [];
  for (const [i, p] of pages.entries()) {
    try {
      const a = walkPage(PDFLib, doc, p);
      const row = out.pageDetails[i];
      walks.push({ images: a.images, streams: a.streams, undecodable: a.undecodable, page: i + 1 });
      if (a.undecodable) row.notChecked.push('stream-decode');
      if (a.thin) row.warnings.push('thin-lines');
      if (a.transparency) row.warnings.push('transparency');
      if (a.undecodable) content.walkError = true;
      content.checked++;
      content.thin += a.thin;
      if (a.transparency) content.transparency = true;
      for (const c of a.colors) content.colors.add(c);
      const images = a.images.map(x => x.box), all = [...a.text, ...a.shapes, ...images];
      if (!all.length) { if (!a.undecodable) content.blank.push(i + 1); continue; }
      const hash = pageHash(PDFLib, a);
      (content.duplicates[hash] || (content.duplicates[hash] = [])).push(i + 1);
      const box = readBox(p.node, 'MediaBox') || { x: 0, y: 0, w: p.getWidth(), h: p.getHeight() };
      const L = box.x, R = box.x + box.w, B = box.y, T = box.y + box.h;
      if (all.some(([x1, y1, x2, y2]) => x1 < L - eps || x2 > R + eps || y1 < B - eps || y2 > T + eps)) content.outside.push(i + 1);
      if (p.getRotation().angle % 360 !== 0) continue;
      const spineLeft = i % 2 === 0; // page 1 is a right-hand page: its binding edge is on the left
      const near = ([x1, , x2]) => (spineLeft ? x1 - L : R - x2) < gutter - eps;
      // Artwork that runs to the page edge is a background or bleed, not a margin fault.
      const reachesEdge = ([x1, y1, x2, y2]) => x1 <= L + 1 || x2 >= R - 1 || y1 <= B + 1 || y2 >= T - 1;
      if (a.text.some(near) || [...a.shapes, ...images].some(b => near(b) && !reachesEdge(b))) content.gutter.push(i + 1);
      if (a.text.some(([x1, y1, x2, y2]) => (spineLeft ? R - x2 : x1 - L) < edge - eps || y1 - B < edge - eps || T - y2 < edge - eps)) content.edge.push(i + 1);
    } catch {
      content.walkError = true;
      out.pageDetails[i].notChecked.push('content');
    }
  }
  const dupGroups = Object.values(content.duplicates).filter(g => g.length > 1);
  out.content = { ...content, duplicates: dupGroups, colors: [...content.colors] };

  const descendants = new Set();
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict) || obj.lookup(PDFName.of('Subtype'))?.toString() !== '/Type0') continue;
    const arr = obj.lookup(PDFName.of('DescendantFonts'));
    if (arr instanceof PDFArray) for (let i = 0; i < arr.size(); i++) descendants.add(arr.lookup(i));
  }
  for (const [, raw] of doc.context.enumerateIndirectObjects()) {
    const obj = raw instanceof PDFLib.PDFRawStream ? raw.dict : raw;
    if (!(obj instanceof PDFDict)) continue;
    const type = obj.lookup(PDFName.of('Type'));
    if (!type) continue;
    const t = type.toString();
    if (t === '/Font') {
      if (descendants.has(obj)) continue;
      out.fonts.total++;
      let base = (obj.lookup(PDFName.of('BaseFont')) || { toString: () => '' }).toString().split('/').pop();
      const sub = (obj.lookup(PDFName.of('Subtype')) || { toString: () => '' }).toString();
      let descriptor = obj.lookup(PDFName.of('FontDescriptor'));
      if (sub === '/Type0') {
        const desc = obj.lookup(PDFName.of('DescendantFonts'));
        const child = desc instanceof PDFArray ? desc.lookup(0) : null;
        if (child instanceof PDFDict) { descriptor = child.lookup(PDFName.of('FontDescriptor')); const cb = child.lookup(PDFName.of('BaseFont')); if (cb) base = cb.toString().split('/').pop(); }
      }
      if (sub === '/Type3') { out.fonts.type3++; continue; }
      let embedded = false;
      if (descriptor instanceof PDFDict) embedded = ['FontFile', 'FontFile2', 'FontFile3'].some(f => descriptor.lookup(PDFName.of(f)) instanceof PDFLib.PDFRawStream);
      if (embedded) out.fonts.embedded++;
      else { if (sub === '/Type1' && ['Helvetica', 'Times-Roman', 'Courier'].some(s => base.startsWith(s))) out.fonts.standard.push(base); out.fonts.unembedded.push(base); }
    } else if (t === '/XObject' && (obj.lookup(PDFName.of('Subtype')) || { toString: () => '' }).toString() === '/Image') {
      out.images.count++;
      const w = obj.lookup(PDFName.of('Width')), h = obj.lookup(PDFName.of('Height'));
      if (w && h && out.images.native.length < 200) out.images.native.push([w.asNumber(), h.asNumber()]);
    }
  }
  if (out.pageIssues.mismatches.length) F.errors.push(['dimensions', 'Page size differs from the expected trim' + (expected.bleed ? ' plus bleed' : '') + ' on pages: ' + out.pageIssues.mismatches.slice(0, 40).join(', ') + (out.pageIssues.mismatches.length > 40 ? '…' : ''), 'أبعاد الصفحات تخالف المقاس المطلوب' + (expected.bleed ? ' مع النزف' : '') + ' في صفحات: ' + out.pageIssues.mismatches.slice(0, 40).join(', ')]);
  if (out.pageIssues.trimBox.length) F.warnings.push(['trimbox', 'TrimBox differs from the expected size on pages: ' + out.pageIssues.trimBox.slice(0, 40).join(', '), 'TrimBox يخالف المقاس المطلوب في صفحات: ' + out.pageIssues.trimBox.slice(0, 40).join(', ')]);
  if (out.pageIssues.cropBox.length) F.warnings.push(['cropbox', 'CropBox differs from the expected size on pages: ' + out.pageIssues.cropBox.slice(0, 40).join(', '), 'CropBox يخالف المقاس المطلوب في صفحات: ' + out.pageIssues.cropBox.slice(0, 40).join(', ')]);
  if (out.pageIssues.mixedSize.length) F.errors.push(['mixed-size', 'Mixed page sizes detected on pages: ' + out.pageIssues.mixedSize.slice(0, 40).join(', '), 'أحجام صفحات مختلطة في: ' + out.pageIssues.mixedSize.slice(0, 40).join(', ')]);
  if (out.pageIssues.rotated.length) F.warnings.push(['rotation', 'Rotated pages (rotation is preserved; verify it is intended): ' + out.pageIssues.rotated.slice(0, 40).join(', '), 'صفحات مدورة (يحتفظ الملف بالدوران؛ تأكد من قصده): ' + out.pageIssues.rotated.slice(0, 40).join(', ')]);
  if (out.fonts.unembedded.length) F.errors.push(['fonts', 'Fonts without an embedded font program: ' + [...new Set(out.fonts.unembedded)].slice(0, 20).join(', ') + '. Embed fonts in your authoring software before exporting.', 'خطوط بدون تضمين: ' + [...new Set(out.fonts.unembedded)].slice(0, 20).join(', ') + '. صدّر الملف مع تضمين الخطوط من برنامج التأليف.']);
  const places = analyzeImagePlacements(PDFLib, doc, walks);
  out.images.placements = places.list;
  for (const item of places.list) {
    const row = out.pageDetails[item.page - 1];
    const value = Math.min(item.ppiX, item.ppiY);
    if (Number.isFinite(value)) row.minPpi = Math.min(row.minPpi ?? Infinity, value);
  }
  const mark = (numbers, code, level = 'warnings') => {
    for (const page of numbers) out.pageDetails[page - 1][level].push(code);
  };
  mark(out.pageIssues.mismatches, 'dimensions', 'errors');
  mark(out.pageIssues.mixedSize, 'mixed-size');
  mark(out.pageIssues.rotated, 'rotation');
  mark(out.pageIssues.trimBox, 'trimbox');
  mark(out.pageIssues.cropBox, 'cropbox');
  mark(content.gutter, 'gutter');
  mark(content.edge, 'outer-margin');
  mark(content.outside, 'out-of-page');
  mark(content.blank, 'blank-pages');
  for (const group of dupGroups) {
    mark(group, 'duplicate-pages');
    for (const page of group) out.pageDetails[page - 1].similarTo = group[0] === page ? group[1] : group[0];
  }
  for (const row of out.pageDetails) {
    if (row.minPpi !== null && row.minPpi < 299.5) row.warnings.push('dpi');
    if (row.rotation) row.notChecked.push('rotated-margins');
  }
  const minPpi = places.list.length ? Math.min(...places.list.map(p => Math.min(p.ppiX, p.ppiY))) : null;
  out.images.minPpi = minPpi;
  if (places.list.length) {
    if (minPpi !== null && minPpi < 299.5) F.warnings.push(['dpi', 'Images placed below 300 PPI at their placed size (lowest ' + minPpi + ' PPI). Upscaling cannot restore missing detail; use higher-resolution sources.', 'صور موضوعة بدقة أقل من 300 نقطة/بوصة عند مقاسها (أقلها ' + minPpi + '). تكبير الصور لا يستعيد التفاصيل؛ استخدم مصادر أعلى دقة.']);
    else F.info.push(['dpi-ok', 'All placed images are at or above 300 PPI at their placed size (lowest ' + minPpi + ' PPI).', 'كل الصور الموضوعة بدقة 300 نقطة/بوصة أو أعلى عند مقاسها (أقلها ' + minPpi + ').']);
  }
  if (places.undecodable) F.notChecked.push(['stream-decode', places.undecodable + ' content stream(s) could not be decoded for image placement analysis.', places.undecodable + ' تدفق(ات) محتوى تعذّر فك ترميزها لتحليل دقة الصور.']);
  if (!places.list.length && !places.undecodable) F.info.push(['images', 'No placed raster images detected.', 'لم يتم رصد صور نقطية موضوعة.']);
  if (out.content.outside.length) F.warnings.push(['out-of-page', 'Content extends beyond the page box on pages: ' + out.content.outside.slice(0, 40).join(', '), 'المحتوى يتجاوز حدود الصفحة في: ' + out.content.outside.slice(0, 40).join(', ')]);
  if (out.content.gutter.length) F.warnings.push(['gutter', 'Content may be inside the required binding margin on pages: ' + out.content.gutter.slice(0, 40).join(', '), 'قد يكون المحتوى داخل هامش التجليد المطلوب في: ' + out.content.gutter.slice(0, 40).join(', ')]);
  if (out.content.edge.length) F.warnings.push(['outer-margin', 'Text may be closer than ' + (expected.bleed ? '0.375' : '0.25') + ' in to the outside, top or bottom page edge on pages: ' + out.content.edge.slice(0, 40).join(', '), 'قد يكون النص أقرب من ' + (expected.bleed ? '0.375' : '0.25') + ' بوصة لحافة الصفحة الخارجية أو العلوية أو السفلية في: ' + out.content.edge.slice(0, 40).join(', ')]);
  if (out.content.blank.length) F.warnings.push(['blank-pages', 'Potentially blank pages (can be intentional): ' + out.content.blank.slice(0, 40).join(', '), 'صفحات فارغة محتملة (قد تكون مقصودة): ' + out.content.blank.slice(0, 40).join(', ')]);
  if (out.content.duplicates.length) F.warnings.push(['duplicate-pages', 'Potentially duplicated page content (can be intentional): pages ' + out.content.duplicates.map(g => g.join('/')).slice(0, 20).join(', '), 'محتوى صفحات مكرر محتمل (قد يكون مقصودًا): صفحات ' + out.content.duplicates.map(g => g.join('/')).slice(0, 20).join(', ')]);
  if (out.content.thin) F.warnings.push(['thin-lines', out.content.thin + ' drawn line(s) thinner than the 0.75 pt minimum KDP asks for.', out.content.thin + ' خط مرسوم أرفع من الحد الأدنى في KDP وهو 0.75 نقطة.']);
  if (out.content.transparency) F.warnings.push(['transparency', 'Transparency detected (ExtGState below 1). Flattening avoids printing surprises.', 'شفافية مكتشفة (ExtGState أقل من 1). تسطيح الشفافية يمنع مفاجآت الطباعة.']);
  if (out.content.colors.length) F.info.push(['colors', 'Color operators used: ' + out.content.colors.join(', ') + '. RGB content is converted by the printing pipeline; verify colors in KDP Print Previewer.', 'أنماط الألوان المستخدمة: ' + out.content.colors.join(', ') + '. يتحول RGB عند الطباعة؛ راجع الألوان في KDP Print Previewer.']);
  if (out.content.walkError) F.notChecked.push(['content-walk', 'Some content streams could not be analyzed for boundaries.', 'بعض تدفقات المحتوى تعذّر تحليلها للحدود.']);
  F.notChecked.push(['margins', 'Margin results are calculated from the file and can miss unusual artwork. Confirm every page in KDP Print Previewer.', 'نتائج الهوامش محسوبة من الملف وقد تفوتها رسومات غير معتادة. راجع كل صفحة في KDP Print Previewer.']);
  return out;
}

function hashText(s) { let h = 5381; for (let i = 0; i < s.length; i++) { h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; } return h.toString(16); }
export function gutterInches(pages) { return pages <= 150 ? .375 : pages <= 300 ? .5 : pages <= 500 ? .625 : pages <= 700 ? .75 : .875; }
// Normalize resource aliases only when they resolve to the same indirect
// object. Different resources are not duplicates merely because names match.
function pageHash(PDFLib, walk) {
  const { PDFName, PDFDict, PDFRef } = PDFLib, res = walk.resources;
  const text = new TextDecoder('latin1').decode(walk.bytes);
  return hashText(text.replace(/\/([^\s\/<>\[\](){}%]+)(\s+[+-]?(?:\d*\.?\d+)\s+Tf|\s+Do|\s+gs)\b/g, (match, name, tail) => {
    const category = tail.endsWith('Tf') ? 'Font' : tail.endsWith('Do') ? 'XObject' : 'ExtGState';
    const group = res instanceof PDFDict ? res.lookup(PDFName.of(category)) : null;
    const ref = group instanceof PDFDict ? group.get(PDFName.of(name)) : null;
    return ref instanceof PDFRef ? '/' + category + '-' + ref.objectNumber + '-' + ref.generationNumber + tail : match;
  }));
}
const ppi = (px, pts) => Math.round(px * 7200 / pts) / 100;
const placement = i => ({ srcW: i.srcW, srcH: i.srcH, placedPt: [Math.round(i.sx * 100) / 100, Math.round(i.sy * 100) / 100], ppiX: ppi(i.srcW, i.sx), ppiY: ppi(i.srcH, i.sy) });
export function analyzeImagePlacements(PDFLib, doc, walks = doc.getPages().map(p => walkPage(PDFLib, doc, p))) {
  return { list: walks.flatMap((w, i) => w.images.map(image => ({ ...placement(image), page: w.page ?? i + 1 }))), undecodable: walks.reduce((n, w) => n + w.undecodable, 0), streamsTotal: walks.reduce((n, w) => n + w.streams, 0) };
}

export function preflightReport(r, lang) {
  const ar = lang === 'ar', t = (a, b) => ar ? a : b;
  const c = severityCounts(r.findings);
  const lines = [];
  lines.push(t('الصفحات: ', 'Pages: ') + r.pages + ' | ' + t('المقاس المطلوب: ', 'Expected: ') + round3(r.expected.width) + ' × ' + round3(r.expected.height) + ' in');
  lines.push(t('اختلافات الأبعاد: ', 'Dimension mismatches: ') + r.pageIssues.mismatches.length + (r.pageIssues.mismatches.length ? ' (' + r.pageIssues.mismatches.slice(0, 40).join(', ') + ')' : '') + ' | ' + t('صفحات مدورة: ', 'Rotated pages: ') + r.pageIssues.rotated.length);
  lines.push(t('أخطاء مؤكدة: ', 'Confirmed errors: ') + c.errors + ' | ' + t('تحذيرات: ', 'Warnings: ') + c.warnings + ' | ' + t('ملاحظات: ', 'Info: ') + c.info + ' | ' + t('غير مفحوص: ', 'Not checked: ') + c.notChecked);
  lines.push(t('الخطوط: ', 'Fonts: ') + r.fonts.total + ' | ' + t('مضمّنة: ', 'Embedded: ') + r.fonts.embedded + ' | ' + t('غير مضمّنة: ', 'Unembedded: ') + [...new Set(r.fonts.unembedded)].length + ' | ' + t('الصور: ', 'Images: ') + r.images.count + (r.images.minPpi != null ? ' | ' + t('أقل دقة موضعية: ', 'Lowest placed PPI: ') + r.images.minPpi : ''));
  lines.push(t('خارج الصفحة: ', 'Outside page: ') + r.content.outside.length + ' | ' + t('قرب التجليد: ', 'Near binding: ') + r.content.gutter.length + ' | ' + t('نص قرب الحواف: ', 'Text near edges: ') + r.content.edge.length + ' | ' + t('فارغة محتملة: ', 'Potentially blank: ') + r.content.blank.length + ' | ' + t('مكررة محتملة: ', 'Potentially duplicated: ') + r.content.duplicates.length + ' | ' + t('خطوط رفيعة: ', 'Thin lines: ') + r.content.thin + (r.content.transparency ? ' | ' + t('شفافية مكتشفة', 'transparency found') : ''));
  for (const [, en, arab] of r.findings.errors) lines.push('• ' + t(arab, en));
  for (const [, en, arab] of r.findings.warnings) lines.push('• ' + t(arab, en));
  for (const [, en, arab] of r.findings.info) lines.push('• ' + t(arab, en));
  for (const [, en, arab] of r.findings.notChecked) lines.push('· ' + t(arab, en));
  lines.push(c.errors === 0 ? t('لم يتم رصد مشاكل ضمن الفحوص المنفذة. القبول النهائي تحدده أمازون KDP.', 'No issues detected by the checks performed. Final acceptance is determined by Amazon KDP.') : t('صحح الأخطاء المؤكدة قبل الرفع.', 'Fix the confirmed errors before submitting.'));
  return lines;
}
export function preflightJson(r, meta) { return JSON.stringify({ tool: 'KDP Cover Fixer interior preflight', version: 2, printProfile: r.printProfile, language: meta.lang, checks: meta.cards, generatedAt: meta.generatedAt, fileName: meta.fileName, fileSize: meta.fileSize, encrypted: r.encrypted, pages: r.pages, expected: r.expected, pageIssues: r.pageIssues, pageDetails: r.pageDetails, fonts: { total: r.fonts.total, embedded: r.fonts.embedded, unembedded: [...new Set(r.fonts.unembedded)], type3: r.fonts.type3 }, images: { count: r.images.count, native: r.images.native, placements: r.images.placements, minPpi: r.images.minPpi }, content: r.content, findings: r.findings, disclaimer: 'A diagnostic report is not a generated book. Final acceptance is determined by Amazon KDP.' }, null, 2); }
