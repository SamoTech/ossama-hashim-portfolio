// Content stream interpreter used by the interior and cover PDF checks.
// Works on raw bytes so strings, hex strings, dictionaries and inline images
// are never mistaken for drawing operators.
const IDENTITY = [1, 0, 0, 1, 0, 0];
export function matMul(m, c) { return [m[0]*c[0]+m[1]*c[2], m[0]*c[1]+m[1]*c[3], m[2]*c[0]+m[3]*c[2], m[2]*c[1]+m[3]*c[3], m[4]*c[0]+m[5]*c[2]+c[4], m[4]*c[1]+m[5]*c[3]+c[5]]; }
const WS = new Set([0, 9, 10, 12, 13, 32]);
const DELIM = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);
const regular = c => c !== undefined && !WS.has(c) && !DELIM.has(c);
const hexVal = c => c >= 48 && c <= 57 ? c - 48 : c >= 65 && c <= 70 ? c - 55 : c >= 97 && c <= 102 ? c - 87 : -1;

export class Lexer {
  constructor(bytes) { this.b = bytes; this.i = 0; }
  skip() {
    const b = this.b;
    while (this.i < b.length) {
      if (WS.has(b[this.i])) this.i++;
      else if (b[this.i] === 37) { while (this.i < b.length && b[this.i] !== 10 && b[this.i] !== 13) this.i++; }
      else break;
    }
  }
  word() { const s = this.i; while (regular(this.b[this.i])) this.i++; return String.fromCharCode(...this.b.subarray(s, Math.min(this.i, s + 256))); }
  // Returns undefined at the end of the stream.
  next() {
    this.skip();
    const b = this.b, c = b[this.i];
    if (c === undefined) return undefined;
    if (c === 47) { this.i++; return { name: this.word().replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))) }; }
    if (c === 40) return { str: this.literal() };
    if (c === 60) { if (b[this.i + 1] === 60) { this.i += 2; return { dict: this.until('>>') }; } return { str: this.hex() }; }
    if (c === 62) { this.i += b[this.i + 1] === 62 ? 2 : 1; return { end: '>>' }; }
    if (c === 91) { this.i++; return { arr: this.until(']') }; }
    if (c === 93) { this.i++; return { end: ']' }; }
    if (DELIM.has(c)) { this.i++; return { end: String.fromCharCode(c) }; }
    const w = this.word();
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) return parseFloat(w);
    if (/^[+-]{2,}[\d.]+$/.test(w)) return parseFloat(w.replace(/^[+-]+/, '-'));
    return { op: w };
  }
  until(end) { const out = []; for (;;) { const t = this.next(); if (t === undefined || t.end === end) return out; if (!t.end) out.push(t); } }
  literal() {
    const b = this.b, out = []; let depth = 1; this.i++;
    while (this.i < b.length) {
      const c = b[this.i++];
      if (c === 92) {
        const e = b[this.i++];
        if (e >= 48 && e <= 55) { let v = e - 48; for (let k = 0; k < 2 && b[this.i] >= 48 && b[this.i] <= 55; k++) v = v * 8 + b[this.i++] - 48; out.push(v & 255); }
        else if (e === 13) { if (b[this.i] === 10) this.i++; }
        else if (e !== 10) out.push({ 110: 10, 114: 13, 116: 9, 98: 8, 102: 12 }[e] ?? e);
      } else if (c === 40) { depth++; out.push(c); }
      else if (c === 41) { if (--depth === 0) break; out.push(c); }
      else out.push(c);
    }
    return out;
  }
  hex() { const b = this.b, n = []; this.i++; while (this.i < b.length && b[this.i] !== 62) { const v = hexVal(b[this.i++]); if (v >= 0) n.push(v); } this.i++; if (n.length % 2) n.push(0); const out = []; for (let k = 0; k < n.length; k += 2) out.push(n[k] * 16 + n[k + 1]); return out; }
  // Called after BI: reads the dictionary and jumps past the binary data.
  inlineImage() {
    const d = {}; let key = null;
    for (;;) { const t = this.next(); if (t === undefined) return null; if (t.op === 'ID') break; if (key === null) key = t.name ?? null; else { d[key] = t; key = null; } }
    const b = this.b; this.i++;
    while (this.i < b.length) { if (b[this.i] === 69 && b[this.i + 1] === 73 && WS.has(b[this.i - 1]) && !regular(b[this.i + 2])) { this.i += 2; break; } this.i++; }
    return { w: d.W ?? d.Width, h: d.H ?? d.Height };
  }
}

function fontMetrics(PDFLib, font) {
  const { PDFName, PDFArray, PDFDict } = PDFLib, get = (d, k) => d.lookup(PDFName.of(k));
  const num = v => v && v.asNumber ? v.asNumber() : undefined;
  const sub = String(get(font, 'Subtype') || '');
  if (sub === '/Type0') {
    const arr = get(font, 'DescendantFonts'), child = arr instanceof PDFArray ? arr.lookup(0) : null, w = new Map();
    const dw = child instanceof PDFDict ? num(get(child, 'DW')) ?? 1000 : 1000, list = child instanceof PDFDict ? get(child, 'W') : null;
    if (list instanceof PDFArray) for (let i = 0; i < list.size();) {
      const first = num(list.lookup(i)), second = list.lookup(i + 1);
      if (second instanceof PDFArray) { for (let k = 0; k < second.size(); k++) w.set(first + k, num(second.lookup(k))); i += 2; }
      else { const last = num(second), v = num(list.lookup(i + 2)); for (let c = first; c <= last && c - first < 70000; c++) w.set(c, v); i += 3; }
    }
    return { bytes: 2, width: c => (w.get(c) ?? dw) / 1000 };
  }
  const widths = get(font, 'Widths'), first = num(get(font, 'FirstChar')) ?? 0;
  let unit = 1 / 1000;
  if (sub === '/Type3') { const m = get(font, 'FontMatrix'); if (m instanceof PDFArray) unit = Math.abs(num(m.lookup(0)) || unit); }
  return { bytes: 1, width: c => { const v = widths instanceof PDFArray && c >= first && c - first < widths.size() ? num(widths.lookup(c - first)) : undefined; return v === undefined ? .5 : v * unit; } };
}

const boxOf = pts => { let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity; for (const [x, y] of pts) { if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; } return [x1, y1, x2, y2]; };
const clipBox = (a, c) => { if (!c) return a; const r = [Math.max(a[0], c[0]), Math.max(a[1], c[1]), Math.min(a[2], c[2]), Math.min(a[3], c[3])]; return r[0] <= r[2] && r[1] <= r[3] ? r : null; };
const at = (m, x, y) => [m[0]*x + m[2]*y + m[4], m[1]*x + m[3]*y + m[5]];

export function decode(PDFLib, stream) { return PDFLib.decodePDFRawStream(stream).decode(); }
export function pageStreams(PDFLib, doc, page) {
  const { PDFName, PDFArray } = PDFLib, raw = page.node.get(PDFName.of('Contents')), contents = raw ? doc.context.lookup(raw) : null;
  if (contents instanceof PDFArray) return Array.from({ length: contents.size() }, (_, i) => doc.context.lookup(contents.get(i))).filter(Boolean);
  return contents ? [contents] : [];
}
export function walkPage(PDFLib, doc, page) {
  const { PDFName, PDFDict, PDFArray, PDFRawStream } = PDFLib, N = k => PDFName.of(k);
  const out = { text: [], shapes: [], images: [], thin: 0, transparency: false, colors: new Set(), streams: 0, undecodable: 0, bytes: null, resources: null };
  const chunks = [];
  for (const s of pageStreams(PDFLib, doc, page)) { out.streams++; try { chunks.push(decode(PDFLib, s)); } catch { out.undecodable++; } }
  // The parts of a Contents array form one stream: state carries across them.
  const bytes = new Uint8Array(chunks.reduce((n, c) => n + c.length + 1, 0)); let pos = 0;
  for (const c of chunks) { bytes.set(c, pos); pos += c.length; bytes[pos++] = 10; }
  out.bytes = bytes;
  const fonts = new Map();
  const resOf = r => r instanceof PDFDict ? r : null;
  const entry = (res, group, name) => { const g = res && res.lookup(N(group)); return g instanceof PDFDict ? g.lookup(N(name)) : undefined; };
  const run = (data, res, ctm0, clip0, depth) => {
    const lex = new Lexer(data);
    let gs = { ctm: ctm0, clip: clip0, lw: 1, font: null, size: 0, tc: 0, tw: 0, tz: 1, tl: 0, rise: 0, mode: 0 };
    const stack = []; let args = [], path = [], cur = [0, 0], pendingClip = false, tm = IDENTITY, tlm = IDENTITY;
    const num = k => { const v = args[args.length - k]; return typeof v === 'number' ? v : NaN; };
    const nums = n => { const a = args.slice(-n); return a.length === n && a.every(v => typeof v === 'number') ? a : null; };
    const P = (x, y) => { cur = [x, y]; path.push(at(gs.ctm, x, y)); };
    const image = (w, h) => {
      const m = gs.ctm, sx = Math.hypot(m[0], m[1]), sy = Math.hypot(m[2], m[3]);
      if (!(w > 0 && h > 0 && sx > 1e-6 && sy > 1e-6)) return;
      const box = clipBox(boxOf([[0, 0], [1, 0], [0, 1], [1, 1]].map(p => at(m, ...p))), gs.clip);
      if (box) out.images.push({ srcW: w, srcH: h, sx, sy, box });
    };
    const paint = (fill, stroke) => {
      if ((fill || stroke) && path.length) {
        const scale = Math.sqrt(Math.abs(gs.ctm[0] * gs.ctm[3] - gs.ctm[1] * gs.ctm[2])), box = clipBox(boxOf(path), gs.clip);
        if (box) { out.shapes.push(box); if (stroke && gs.lw * scale < .75 - 1e-6) out.thin++; }
      }
      if (pendingClip && path.length) gs.clip = clipBox(boxOf(path), gs.clip) || [0, 0, 0, 0];
      pendingClip = false; path = [];
    };
    const show = codes => {
      const f = gs.font, step = f ? f.bytes : 1; let w = 0, visible = false;
      for (let i = 0; i + step <= codes.length; i += step) {
        const c = step === 2 ? codes[i] * 256 + codes[i + 1] : codes[i], space = step === 1 && c === 32;
        w += ((f ? f.width(c) : .5) * gs.size + gs.tc + (space ? gs.tw : 0)) * gs.tz;
        if (!space) visible = true;
      }
      if (visible && gs.mode !== 3 && gs.mode !== 7) {
        const m = matMul(tm, gs.ctm), lo = gs.rise - gs.size * .2, hi = gs.rise + gs.size * .7;
        const box = clipBox(boxOf([at(m, 0, lo), at(m, w, lo), at(m, 0, hi), at(m, w, hi)]), gs.clip);
        if (box) out.text.push(box);
      }
      tm = matMul([1, 0, 0, 1, w, 0], tm);
    };
    const move = (x, y) => { tlm = matMul([1, 0, 0, 1, x, y], tlm); tm = tlm; };
    const color = { g: 'gray', G: 'gray', rg: 'rgb', RG: 'rgb', k: 'cmyk', K: 'cmyk', cs: 'named', CS: 'named' };
    for (let t = lex.next(); t !== undefined; t = lex.next()) {
      if (t.op === undefined) { if (!t.end) { args.push(t); if (args.length > 64) args.shift(); } continue; }
      let a;
      switch (t.op) {
        case 'q': stack.push({ ...gs }); break;
        case 'Q': if (stack.length) gs = stack.pop(); break;
        case 'cm': if ((a = nums(6))) gs.ctm = matMul(a, gs.ctm); break;
        case 'w': if (!isNaN(num(1))) gs.lw = num(1); break;
        case 'm': case 'l': if ((a = nums(2))) P(...a); break;
        case 'c': if ((a = nums(6))) { P(a[0], a[1]); P(a[2], a[3]); P(a[4], a[5]); } break;
        case 'v': case 'y': if ((a = nums(4))) { P(a[0], a[1]); P(a[2], a[3]); } break;
        case 're': if ((a = nums(4))) { const [x, y, w, h] = a; P(x + w, y); P(x + w, y + h); P(x, y + h); P(x, y); } break;
        case 'W': case 'W*': pendingClip = true; break;
        case 'n': paint(false, false); break;
        case 'f': case 'F': case 'f*': paint(true, false); break;
        case 'S': case 's': paint(false, true); break;
        case 'B': case 'B*': case 'b': case 'b*': paint(true, true); break;
        case 'BT': tm = tlm = IDENTITY; break;
        case 'Tf': {
          gs.size = num(1) || 0; const name = args[args.length - 2]?.name, dict = name !== undefined ? entry(res, 'Font', name) : null;
          if (dict instanceof PDFDict) { if (!fonts.has(dict)) fonts.set(dict, fontMetrics(PDFLib, dict)); gs.font = fonts.get(dict); } else gs.font = null; break;
        }
        case 'Tc': gs.tc = num(1) || 0; break;
        case 'Tw': gs.tw = num(1) || 0; break;
        case 'Tz': gs.tz = (num(1) || 100) / 100; break;
        case 'TL': gs.tl = num(1) || 0; break;
        case 'Ts': gs.rise = num(1) || 0; break;
        case 'Tr': gs.mode = num(1) || 0; break;
        case 'Tm': if ((a = nums(6))) tm = tlm = a; break;
        case 'Td': if ((a = nums(2))) move(...a); break;
        case 'TD': if ((a = nums(2))) { gs.tl = -a[1]; move(...a); } break;
        case 'T*': move(0, -gs.tl); break;
        case 'Tj': if (args.at(-1)?.str) show(args.at(-1).str); break;
        case "'": move(0, -gs.tl); if (args.at(-1)?.str) show(args.at(-1).str); break;
        case '"': gs.tw = num(3) || 0; gs.tc = num(2) || 0; move(0, -gs.tl); if (args.at(-1)?.str) show(args.at(-1).str); break;
        case 'TJ': for (const e of args.at(-1)?.arr || []) { if (typeof e === 'number') tm = matMul([1, 0, 0, 1, -e / 1000 * gs.size * gs.tz, 0], tm); else if (e.str) show(e.str); } break;
        case 'gs': {
          const g = entry(res, 'ExtGState', args.at(-1)?.name ?? '');
          if (g instanceof PDFDict) { for (const k of ['CA', 'ca']) { const v = g.lookup(N(k)); if (v?.asNumber && v.asNumber() < 1) out.transparency = true; } const lw = g.lookup(N('LW')); if (lw?.asNumber) gs.lw = lw.asNumber(); }
          break;
        }
        case 'BI': { const im = lex.inlineImage(); if (im) image(im.w, im.h); break; }
        case 'sh': { const box = gs.clip; if (box) out.shapes.push(box); break; }
        case 'Do': {
          const raw = entry(res, 'XObject', args.at(-1)?.name ?? '');
          if (!(raw instanceof PDFRawStream)) break;
          const d = raw.dict, sub = String(d.lookup(N('Subtype')) || '');
          if (sub === '/Image') { image(d.lookup(N('Width'))?.asNumber?.(), d.lookup(N('Height'))?.asNumber?.()); break; }
          if (sub !== '/Form' || depth > 8) break;
          let data2; try { data2 = decode(PDFLib, raw); } catch { out.undecodable++; break; }
          const mtx = d.lookup(N('Matrix')), bbox = d.lookup(N('BBox')), arr = v => Array.from({ length: v.size() }, (_, i) => v.lookup(i).asNumber());
          const ctm = mtx instanceof PDFArray ? matMul(arr(mtx), gs.ctm) : gs.ctm;
          let clip = gs.clip;
          if (bbox instanceof PDFArray) { const [x1, y1, x2, y2] = arr(bbox); clip = clipBox(boxOf([at(ctm, x1, y1), at(ctm, x2, y1), at(ctm, x1, y2), at(ctm, x2, y2)]), gs.clip) || [0, 0, 0, 0]; }
          run(data2, resOf(d.lookup(N('Resources'))) || res, ctm, clip, depth + 1);
          break;
        }
        default: if (color[t.op]) out.colors.add(color[t.op]);
      }
      args = [];
    }
  };
  const res = page.node.Resources ? page.node.Resources() : null;
  out.resources = res;
  run(bytes, resOf(res), IDENTITY, null, 0);
  return out;
}
