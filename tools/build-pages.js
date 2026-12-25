#!/usr/bin/env node
/* Writes de/, nl/ and tr/index.html from index.html and tools/strings.js.
     node tools/build-pages.js          write the pages
     node tools/build-pages.js --check  exit 1 if a page is out of date
   Stops when a text has no translation, or a translation is no longer used. */
'use strict';
const fs = require('fs'), path = require('path'), S = require('./strings.js');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const src = read('index.html'), scene = read('assets/scene.js');
const SAME = new Set(['ehcrea tools', '.', 'ehcrea.com', 'erentozlu.com', '© 2026 ehcrea ·', '·', 'T−11:00', 'Mechatronics Design Toolkit', 'EN', 'DE', 'NL', 'TR', 'English', 'Deutsch', 'Nederlands', 'Türkçe']);
const texts = h => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '').split(/<[^>]*>/).map(s => s.trim()).filter(Boolean);
let bad = 0;
const fail = m => { bad++; console.error(m); };
for (const [en] of S.script) if (!scene.includes(`'${en}'`)) fail('Not in scene.js: ' + en);

S.langs.slice(1).forEach((l, n) => {
  const i = n + 1; let h = src;
  // longest first, and only whole texts: between tags or as a complete attribute value
  for (const row of [...S.page].sort((a, b) => b[0].length - a[0].length)) {
    if (!row[i]) fail(`${l}: no translation for ${row[0]}`);
    let used = 0;
    for (const [a, b] of [['>', '<'], ['content="', '"'], ['aria-label="', '"']]) h = h.split(a + row[0] + b).map((p, k) => (k && used++, p)).join(a + '\u0001' + row[i] + b);
    if (!used) fail('Not in index.html: ' + row[0]);
  }
  for (const t of texts(h)) if (!t.startsWith('\u0001') && !SAME.has(t) && texts(src).includes(t) && !S.page.some(r => r[i].split('<br>').includes(t))) fail(`${l}: not translated: ${t}`);
  h = h.replace(/\u0001/g, '');
  for (const u of S.langPages) h = h.split(`href="${u}"`).join(`href="${u}${l}/"`);
  for (const u of S.english) h = h.replace(new RegExp(`(<li><a href="${u}">.*?)</h3>`), `$1 <small>${S.englishOnly[l]}</small></h3>`);
  const dict = Object.fromEntries(S.script.map(r => [r[0], r[i]]));
  h = h.replace('<html lang="en">', `<html lang="${l}">`)
    .replace(/  <meta name="google-site-verification"[^\n]*\n/, '')
    .replace('rel="canonical" href="https://tools.ehcrea.com/"', `rel="canonical" href="https://tools.ehcrea.com/${l}/"`)
    .replace(/(href|src)="(assets\/|favicon|apple-touch)/g, '$1="../$2')
    .replace(/ aria-current="page"/g, '')
    .replace(/href="(\.\/|de\/|nl\/|tr\/)" hreflang="(\w\w)"/g, (_, p, k) => `href="${k === l ? './' : k === 'en' ? '../' : '../' + p}" hreflang="${k}"${k === l ? ' aria-current="page"' : ''}`)
    .replace('<script src="../assets/scene.js">', `<script>window.TEXTS=${JSON.stringify(dict).replace(/</g, '\\u003c')}</script>\n<script src="../assets/scene.js">`)
    .replace('<!doctype html>', '<!doctype html>\n<!-- Generated from index.html by tools/build-pages.js. Do not edit. -->');
  const f = path.join(ROOT, l, 'index.html');
  if (process.argv.includes('--check')) { if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== h) fail(`${l}/index.html is out of date`); }
  else { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, h); }
});
if (bad) process.exit(1);
console.log('de, nl and tr are up to date.');
