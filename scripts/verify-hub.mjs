import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = new URL('https://ossama-hashim.cv/');
const dist = path.resolve('dist');
const htmlFor = url => fs.readFileSync(path.join(dist, new URL(url).pathname.slice(1), 'index.html'), 'utf8');
const attr = (tag, name) => tag.match(new RegExp('\\b' + name + '\\s*=\\s*["\\\']([^"\\\']*)["\\\']', 'i'))?.[1];
function tags(html, name) {
  return [...html.matchAll(new RegExp('<' + name + '\\b[^>]*>', 'gi'))].map(m => m[0]);
}
const registry = JSON.parse(fs.readFileSync('docs/hub/project-registry.json','utf8'));
const urls = [...fs.readFileSync(path.join(dist,'sitemap.xml'),'utf8').matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g)].map(m=>m[1]);
assert.equal(urls.length, registry.source_sitemap.count, 'portfolio sitemap count');
assert.deepEqual(urls, registry.source_sitemap.urls, 'source sitemap matches registry');
assert.equal(new Set(urls).size, urls.length, 'unique sitemap URLs');
const titles = new Set();
let structured = 0;
for (const url of urls) {
  assert.equal(new URL(url).origin, root.origin);
  const html = htmlFor(url);
  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim();
  assert.ok(title && !titles.has(title), url + ': missing/duplicate title');
  titles.add(title);
  const canon = tags(html, 'link').filter(t => attr(t,'rel') === 'canonical');
  assert.equal(canon.length, 1, url + ': one canonical');
  assert.equal(attr(canon[0],'href'), url, url + ': self canonical');
  const meta = tags(html, 'meta');
  assert.ok(meta.some(t=>attr(t,'name')==='description' && attr(t,'content')), url + ': description');
  assert.ok(!meta.some(t=>attr(t,'name')==='robots' && /noindex/i.test(attr(t,'content')||'')), url + ': no accidental noindex');
  assert.equal(tags(html,'h1').length,1,url+': one H1');
  if (/\/books\/|\/privacy\/$|\/terms\/$/.test(new URL(url).pathname)) {
    const card = (key) => meta.find(t => attr(t,'property')===key || attr(t,'name')===key);
    const content = (key) => attr(card(key)||'', 'content');
    assert.equal(content('og:url'), url, url+': OG URL');
    for (const key of ['og:title','og:description','twitter:title','twitter:description','twitter:card']) assert.ok(content(key),url+': '+key);
    for (const key of ['og:image','twitter:image']) {
      const image = new URL(content(key));
      assert.equal(image.origin,root.origin,url+': '+key+' origin');
      assert.ok(fs.existsSync(path.join(dist,image.pathname.slice(1))),url+': '+key+' asset');
    }
  }
  for(const match of html.matchAll(/<script\b([^>]*?)>([\s\S]*?)<\/script>/gi)) {
    if(attr(match[1],'type')==='application/ld+json') { JSON.parse(match[2]); structured++; }
  }
  if (url.includes('/books/') && !url.endsWith('/number-search-series/')) {
    assert.match(html, /href=["']https:\/\/(?:www\.)?amazon\.com\/dp\//i, url+': retailer CTA');
  }
  if (url.endsWith('/number-search-series/')) for (const i of [1,2,3]) assert.ok(html.includes('/books/number-search-volume-'+i+'/'), 'comparison volume '+i);
}
for(const p of registry.projects.filter(p=>['Portfolio','Links'].includes(p.name) || p.hub_url?.includes('/books/'))) {
  assert.ok(urls.includes(p.hub_url), 'registry canonical in source sitemap: '+p.name);
}
const old = 'https://ossama-hashim.cv/books/nostalgic-seasons/';
assert.ok(!urls.includes(old), 'legacy alias not listed');
const redirects = JSON.parse(fs.readFileSync('firebase.json','utf8')).hosting.redirects;
for (const source of ['/books/nostalgic-seasons','/books/nostalgic-seasons/']) {
  assert.ok(redirects.some(r=>r.source===source && r.destination==='/books/nostalgic-seasons-word-search/' && r.type===301), source+' redirect');
}
const home=htmlFor(root);
for(const needle of ['https://play.google.com/store/apps/details?id=com.samotech.mandalaart','Get on Google Play','/apps/keep-or-cancel/testers','/samotech/apps/vitaldiary/','View Closed Beta Details','10 core destinations','/books/number-search-series/']) assert.ok(home.includes(needle), 'home CTA/fact: '+needle);
assert.match(fs.readFileSync(path.join(dist,'404.html'),'utf8'),/<meta[^>]+name="robots"[^>]+content="noindex"/i,'404 noindex');
const zip=fs.readFileSync(path.join(dist,'downloads/ALL-60-CLAUDE-SKILLS.zip'));
assert.equal(zip.subarray(0,4).toString('hex'),'504b0304','companion ZIP header');
assert.equal(structured,24,'JSON-LD baseline');
console.log('PASS: '+urls.length+' canonical HTML routes, unique titles, H1, descriptions, indexability, '+structured+' JSON-LD blocks, book/store/beta CTAs, registry/redirects, 404, companion ZIP signature.');
