import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const { render } = await import('../dist-server/entry-server.js');
const appHtml = render();

const html = template.replace(
  '<div id="root"></div>',
  `<div id="root">${appHtml}</div>`,
);
if (html === template) {
  throw new Error('prerender: #root placeholder not found in dist/index.html');
}
fs.writeFileSync(path.join(distDir, 'index.html'), html);
console.log(
  `prerender: injected ${appHtml.length} chars of static HTML into dist/index.html`,
);
