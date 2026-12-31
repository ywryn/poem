// Keep the book readable via file:// as well as HTTP. Run after editing poems.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const path = name => new URL('./data/' + name, import.meta.url);
const book = JSON.parse(readFileSync(path('poems.json'),'utf8'));
for (const key of ['book1','book2','book3']) {
  assert(book[key].title && book[key].items.length);
  book[key].items.forEach((p, i) => {
    assert(p.text.trim() && (key === 'book1' ? p.id === i + 1 : p.title.trim()));
  });
}
writeFileSync(path('collection.js'), '// Generated from poems.json by prepare.mjs\nconst collection = ' + JSON.stringify(book) + ';\n');

// Static entry points for link scanners that never execute JavaScript or read fragments.
const entries = new URL('./p/', import.meta.url);
mkdirSync(entries, {recursive:true});
const cname = new URL('./CNAME',import.meta.url);
const site = process.env.SITE_URL || (existsSync(cname) ? 'https://'+readFileSync(cname,'utf8').trim() : 'https://ywryn.github.io/poem/');
const base = new URL(site.replace(/\/?$/, '/'));
assert(base.protocol === 'https:' && !base.search && !base.hash);
const home = new URL('./index.html',import.meta.url);
const markup = readFileSync(home,'utf8');
writeFileSync(home,markup.replace(/(<meta property="og:image" content=")[^"]+/, '$1'+new URL('images/book-2.jpg',base).href));
const escape = s => s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function entry(key, name, text, volume=2) {
  const title = escape(name + ' · 任太刚《落叶缤纷》');
  const summary = escape([...text.trim().replace(/\s+/g,' ')].slice(0,76).join(''));
  const asset = 'images/book-'+volume+'.jpg';
  const image = escape(new URL(asset,base).href);
  const href = '../?poem='+key;
  writeFileSync(new URL(key+'.html',entries),`<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${summary}">
<meta property="og:type" content="article">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${summary}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="640">
<meta property="og:image:height" content="640">
<script>location.replace('${href}')</script>
</head><body><a href="${href}"><img src="${image}" width="180" alt="落叶缤纷"><h1>${title}</h1></a>
<p style="white-space:pre-wrap">${escape(text)}</p></body></html>
`);
}
entry('cover','封面诗',book.meta.coverPoem);
entry('opening','闲人不闲',book.meta.preface);
entry('back','封底寄语',book.meta.backCover);
for (const n of [1,2,3]) {
  const volume = book['book'+n];
  volume.items.forEach((p,i)=>entry(n+'-'+(i+1),p.title || volume.title+' · '+(i+1),p.text,n));
}
