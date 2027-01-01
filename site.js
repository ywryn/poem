'use strict';
const $ = selector => document.querySelector(selector);
const html = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
const volumeName = n => '卷' + '一二三'[n-1];
const volumes = [collection.book1, collection.book2, collection.book3];
const works = volumes.flatMap(({items, title}, i) =>
  items.map((p, j) => ({
    ...p, id: (i+1)+'/'+(j+1), volume:i+1, number:j+1,
    title: p.title || title + ' · ' + (j+1)
  }))
);
const preface = { id:'opening', title:'闲人不闲', text:collection.meta.preface, section:'开篇' };
const all = [
  {id:'cover', title:'落叶缤纷', text:collection.meta.coverPoem, section:'封面诗'},
  preface, ...works,
  {id:'back', title:'落叶缤纷', text:collection.meta.backCover, section:'封底寄语'}
];
const byID = id => all.find(p => p.id === id);
// Preserve the original IDs. Line breaks also take up room on a phone.
function groupNotes(notes) {
  const groups = [];
  let group = [], length = 0;
  notes.forEach((p,i) => {
    group.push(p);
    length += p.text.replace(/\s/g,'').length + 6 * (p.text.split('\n').length - 1);
    const remaining = notes.length - i - 1;
    // Keep the last note with its neighbours rather than leaving it alone.
    if (!remaining || (remaining > 1 && group.length >= 2 && (length >= 95 || group.length >= 5))) {
      groups.push(group);
      group = [];
      length = 0;
    }
  });
  return groups;
}
const notePages = groupNotes(works.filter(p => p.volume === 1));
const notesFor = p => p?.volume === 1 ? notePages.find(group => group.includes(p)) : null;
const page = $('#page');
const wechatSigner = /MicroMessenger/i.test(navigator.userAgent) && $('meta[name="wechat-signature"]').content;
const perPage = 18;
// Some chat clients drop the fragment. Retain the poem in the query as well.
const route = () => {
  const poem = new URLSearchParams(location.search).get('poem');
  return !location.hash && poem ? ['read', ...poem.split('-')] : location.hash.slice(1).split('/');
};
const label = p => p.section || volumeName(p.volume)+' · '+volumes[p.volume-1].title;
const readURL = p => '#read/'+p.id;
const picture = n => `<div aria-hidden="true" class="painting art${n}"></div>`;
const action = (text, url) => `<a class="action" href="${url}">${text}${icon('turn-page')}</a>`;

let timer;
function notice(message) {
  $('#notice').textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => $('#notice').textContent = '', 2200);
}
function get(key, fallback) {
  try { return JSON.parse(localStorage.getItem('leaves.'+key)) ?? fallback; }
  catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem('leaves.'+key, JSON.stringify(value)); }
  catch { if (key !== 'last') notice('当前浏览器只能临时保存'); }
}
const saved = new Set(get('saved', []));
let size = get('size',22);
let last = byID(get('last', ''));
let current;
let previousList;

$('#volumes').innerHTML = volumes.map((v,i) => `
  <a href="#catalog/${i+1}" class="volume">
    ${picture(i+1)}
    <div><span class="tag">${volumeName(i+1)}</span>
    <h3>${v.title}</h3>
    <span class="count">${v.items.length} 篇</span> ${icon('turn-page')}</div>
  </a>`).join('');

let picks = ['1/38','2/317','3/5'];
function selections() {
  $('#selections').innerHTML = picks.map(byID).map(p => `
    <a href="${readURL(p)}">
      <small>${label(p)}</small>
      <h3>${html(p.title)}</h3>
      <p>${html(p.text.slice(0,105))}</p>
      <span class="action">阅读全文${icon('turn-page')}</span>
    </a>`).join('');
}
selections();
$('#swap').onclick = () => {
  picks = volumes.map((v,i) => {
    const n = Number(picks[i].split('/')[1]);
    return (i+1)+'/'+(1+(n + Math.floor(Math.random()*(v.items.length-1)))%v.items.length);
  });
  selections();
  reveal($('#selections'));
};

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function reveal(el) {
  if (!reducedMotion.matches && el.animate) {
    el.animate([{opacity:0, translate:'0 5px'}, {opacity:1, translate:'0 0'}],
      {duration:460, easing:'cubic-bezier(.22,.62,.26,1)'});
  }
}
function home() {
  const link = $('.open-book');
  link.href = readURL(last || preface);
  link.querySelector('span').textContent = last ? '继续阅读' : '开卷阅读';
  link.title = last?.title || preface.title;
}
// Poems with four short lines fit the vertical inscription beside the portrait.
const inscriptions = works.filter(p => {
  const lines = p.text.split('\n');
  return p.volume === 2 && lines.length === 4 && p.title.length <= 6 &&
    lines.every(line => /^[^，。？！、：；\s]{5,7}[，。？！]?$/.test(line));
});
let portraitPoem;
function about() {
  const options = inscriptions.filter(p => p !== portraitPoem);
  portraitPoem = options[Math.floor(Math.random() * options.length)];
  const {title, text} = portraitPoem;
  page.innerHTML = `
    <section class="author wrap">
      <figure>
        <img src="images/portrait.webp" width="1254" height="1254" alt="任太刚在海边的水墨肖像">
        <figcaption><h1>任太刚</h1></figcaption>
      </figure>
      <a class="dedication" href="${readURL(portraitPoem)}">
        <h2>${html(title)}</h2>
        <blockquote>${text.split('\n').map(line => `<span>${html(line)}</span>`).join('')}</blockquote>
      </a>
    </section>`;
}

function catalogURL(v, n=1) { return '#catalog/'+v+'/'+n; }
function listing(kind, params) {
  const heading = {catalog:'诗集目录', saved:'我的收藏', search:'搜索诗文'}[kind];
  const v = Number(params[0]) || 0;
  page.innerHTML = `<section class="index wrap">
    <h1 class="ornament">${heading}</h1>
    ${kind === 'search' ? `<div class="field">${icon('magnifier')}<input type="search" aria-label="搜索标题或正文" placeholder="输入篇名或诗句" maxlength="100"></div>` : ''}
    ${kind === 'catalog' ? `<div class="tabs">
      ${['全部', ...volumes.map(b => b.title)].map((s,i) =>
        `<a href="${catalogURL(i)}" ${i===v?'aria-current="page"':''}>${s}</a>`).join('')}
    </div>` : ''}
    <div id="matches"></div>
  </section>`;
  if (kind === 'search') {
    const input = $('.field input');
    try { input.value = decodeURIComponent(params[0] || ''); } catch { input.value = ''; }
    input.oninput = () => {
      history.replaceState(null,'','#search/'+encodeURIComponent(input.value));
      previousList = {href:location.hash, name:'搜索结果'};
      results(kind,0,1,input.value.trim());
    };
  }
  results(kind,v,Number(params[1]) || 1,$('.field input')?.value.trim() || '');
  return heading;
}

function results(kind, v, n, term) {
  const resultsBox = $('#matches');
  const search = kind==='search';
  const favorites = kind==='saved';
  if (search && !term) {
    resultsBox.innerHTML = `<div class="suggestions">试试搜一搜 ${['落叶','桂林','家','清风','岁月'].map(t =>
      `<a href="#search/${encodeURIComponent(t)}">${t}</a>`).join('')}</div>`;
    return;
  }
  const list = favorites ? [...saved].reverse().map(byID).filter(Boolean)
    : search ? all.filter(p => p.title.includes(term) || p.text.includes(term) || label(p).includes(term))
    : works.filter(p => !v || p.volume === v);
  if (!list.length) {
    resultsBox.innerHTML = `<div class="empty">${icon(favorites?'bookmark':'magnifier')}<p>${favorites?'还没有收藏。在阅读时点击“收藏”，就能把喜欢的篇目留在这里。':'没有找到相关诗文，请换个词试试。'}</p>${action('浏览诗集目录','#catalog')}</div>`;
    return;
  }
  const total = Math.ceil(list.length/perPage);
  const at = Math.min(total, Math.max(1, Math.floor(n)));
  const start = (at-1)*perPage;
  const href = k => search ? '#search/'+encodeURIComponent(term)+'/'+k : favorites ? '#saved/list/'+k : catalogURL(v,k);
  const highlight = s => term ? s.split(term).map(html).join('<mark>'+html(term)+'</mark>') : html(s);
  function preview(p) {
    const from = Math.max(0,p.text.indexOf(term)-7);
    return (from?'…':'') + highlight(p.text.slice(from,from+90).replaceAll('\n',' '));
  }
  const row = p => `
    <a href="${readURL(p)}" class="entry">
      <small>${p.section || volumeName(p.volume)+' · '+String(p.number).padStart(3,'0')}</small>
      <div>${p.volume===1 && !search ? `<div class="excerpt">${preview(p)}</div>` :
        `<h3>${highlight(p.title)}</h3><p>${preview(p)}</p>`}</div>${icon('turn-page')}
    </a>`;
  const pages = Array.from({length:total},(_,i)=>i+1).filter(k=>k===1 || k===total || Math.abs(k-at)<=1);
  resultsBox.innerHTML = `
    <div class="summary">共 ${list.length} 篇${favorites?' · 保存在本机':!search && !v?'，另有开篇':''}
      <span>第 ${at} / ${total} 页</span>
    </div>
    <div class="entries">
      ${!search && !favorites && !v && at===1 ? row(preface) : ''}
      ${list.slice(start,start+perPage).map(row).join('')}
    </div>
    ${total>1?`<div class="pagination" role="navigation" aria-label="分页">
      ${at>1?`<a class="backward" href="${href(at-1)}">${icon('turn-page')}上一页</a>`:''}
      <div class="page-numbers">
        ${pages.map((k,i) => (k>pages[i-1]+1?'…':'') + `<a href="${href(k)}" ${k===at?'aria-current="page"':''}>${k}</a>`).join('')}
      </div>
      ${at<total?`<a class="forward" href="${href(at+1)}">下一页${icon('turn-page')}</a>`:''}
    </div>`:''}`;
}

function poemActions(p) {
  return `<button class="save" data-save="${p.id}">${icon('bookmark')}<span></span></button>
    <button data-share="${p.id}" aria-haspopup="dialog">${icon('send')}分享</button>`;
}

function notePage(notes, target) {
  return `<article class="notes">
    <div class="source">卷一　·　第 ${notePages.indexOf(notes)+1} / ${notePages.length} 页</div>
    <h1>${volumes[0].title}</h1>
    <div class="credit">任太刚</div>
    ${notes.map(p => `
      <section class="note${p===target && p!==notes[0]?' located':''}" tabindex="-1" aria-labelledby="note-${p.number}">
        <div class="note-bar">
          <h2 id="note-${p.number}">第 ${p.number} 则</h2>
          ${poemActions(p)}
        </div>
        <div class="lines${p.text.length<=22?' brief':''}">${html(p.text)}</div>
      </section>`).join('')}
  </article>`;
}

function reader(p) {
  current = last = p;
  save('last', p.id);
  const notes = notesFor(p);
  const first = notes ? notes[0] : p;
  const i = all.indexOf(first);
  const prev = notesFor(all[i-1])?.[0] || all[i-1];
  const next = all[i + (notes?.length || 1)];
  const index = catalogURL(p.volume || 0, Math.ceil((p.number || 1)/perPage));
  const prose = p.volume===3 || p.text.split('\n').some(s => s.length>22);
  const origin = previousList || {href:index, name:'诗集目录'};
  page.innerHTML = `
    <section class="reader">
      <div class="reading-bar">
        <a class="backward" href="${html(origin.href)}">${icon('turn-page')}${origin.name}</a>
        <button id="smaller" aria-label="减小字号" title="减小字号">${icon('zoom-out')}</button>
        <button id="larger" aria-label="增大字号" title="增大字号">${icon('zoom-in')}</button>
        ${notes ? '' : poemActions(p)}
      </div>
      ${notes ? notePage(notes,p) : `
      <article>
        <a class="source" href="${index}">${label(p)}${p.volume ? '　'+p.number+' / '+volumes[p.volume-1].items.length : ''}</a>
        <h1>${html(p.title)}</h1>
        <div class="credit">任太刚</div>
        <div class="lines ${prose?'prose':''}">${html(p.text)}</div>
      </article>`}
      <div class="turn">
        ${prev?`<a class="backward" rel="prev" href="${readURL(prev)}">${icon('turn-page')}${notes?'上一页':'上一篇'}</a>`:''}
        <button data-random>${icon('refresh')}随机一篇</button>
        ${next?`<a rel="next" href="${readURL(next)}">${notes?'下一页':'下一篇'}${icon('turn-page')}</a>`:''}
      </div>
    </section>`;
  function changeSize(step) {
    size = Math.max(16, Math.min(34, size+step));
    $('.reader').style.setProperty('--reading-size', size+'px');
    $('#smaller').disabled = size===16;
    $('#larger').disabled = size===34;
    if (step) save('size',size);
  }
  page.querySelectorAll('[data-save]').forEach(button => {
    const id = button.dataset.save;
    function updateSave() {
      const on = saved.has(id);
      button.setAttribute('aria-pressed',String(on));
      button.setAttribute('aria-label',on?'取消收藏':'收藏');
      button.querySelector('span').textContent = on?'已收藏':'收藏';
    }
    button.onclick = () => {
      if (saved.has(id)) saved.delete(id);
      else saved.add(id);
      updateSave();
      save('saved',[...saved]);
    };
    updateSave();
  });
  $('#smaller').onclick = () => changeSize(-2);
  $('#larger').onclick = () => changeSize(2);
  changeSize(0);
}

function menu(show) {
  $('#toggle').setAttribute('aria-expanded',String(show));
  $('#toggle svg use').setAttribute('href', show?'#close':'#menu');
  $('nav').classList.toggle('expanded',show);
}
function focusPage() {
  const target = $('.note.located');
  const searchInput = $('.field input');
  (target || (searchInput && !searchInput.value ? searchInput : $('main'))).focus({preventScroll:true});
  if (target) target.scrollIntoView({block:target.offsetHeight > innerHeight ? 'start' : 'center'});
}
function render() {
  menu(false);
  if ($('#share-sheet').open) $('#share-sheet').close();
  const old = document.body.dataset.view;
  let [kind,...params] = route();
  const p = kind==='read' && byID(params.join('/'));
  // With the WeChat SDK, keep the originally signed URL stable across hash changes.
  if (!wechatSigner && location.protocol !== 'file:') {
    const url = new URL(location.href);
    if (p) url.searchParams.set('poem',p.id.replace('/','-'));
    else url.searchParams.delete('poem');
    if (url.href !== location.href) history.replaceState(null,'',url);
  }
  current = null;
  let title;
  if (p) {
    reader(p);
    title = p.title;
  } else {
    previousList = null;
    if (kind==='author') {
      about();
      title = '关于作者';
    } else if (['search','saved','catalog'].includes(kind)) {
      title = listing(kind,params);
      previousList = {href:location.hash,name:kind==='search'?'搜索结果':title};
    } else {
      kind = 'home';
      home();
    }
  }
  document.body.dataset.view = kind;
  $('.home-link span').textContent = kind === 'home' ? '回到顶部' : '返回首页';
  $('.home-link use').setAttribute('href',kind === 'home' ? '#turn-page' : '#book-mark');
  $('#front').hidden = kind !== 'home';
  page.hidden = kind === 'home';
  if (page.hidden) page.innerHTML = '';
  document.title = (title ? title+' · ':'')+'落叶缤纷 · 任太刚诗集';
  document.querySelectorAll('nav a,.tools a').forEach(a => {
    if (a.hash === '#'+(p?'catalog':kind)) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  window.scrollTo(0,0);
  if (!document.documentElement.classList.contains('opening')) focusPage();
  const destination = kind === 'home' ? $('#front') : page.firstElementChild;
  if (old) {
    if (p && old === 'read') reveal($('article'));
    else if (old === kind && $('#matches')) reveal($('#matches'));
    else reveal(destination);
  }
}

document.addEventListener('click', event => {
  if (event.target.closest('#toggle')) return menu(!$('nav').classList.contains('expanded'));
  menu(false);
  if (event.target.closest('[data-random]')) {
    const visible = notesFor(current) || [current];
    const choices = works.filter(p => !visible.includes(p));
    location.hash = readURL(choices[Math.floor(Math.random()*choices.length)]);
  }
  if (event.target.closest('a')?.hash===location.hash) {
    if (event.target.closest('.home-link')) $('main').focus({preventScroll:true});
    if (route()[0] === 'author') {
      about();
      reveal($('.dedication'));
    }
    window.scrollTo(0,0);
  }
});
document.addEventListener('keydown', event => {
  if (event.key==='Escape') menu(false);
  if (!current || $('#share-sheet').open || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key==='ArrowLeft') $('a[rel=prev]')?.click();
  if (event.key==='ArrowRight') $('a[rel=next]')?.click();
});
// Leave the edges to browser history gestures and never interrupt text selection.
let touch;
page.addEventListener('touchstart', e => {
  const t = e.touches[0];
  touch = e.touches.length === 1 && e.target.closest('article') &&
    t.clientX > 28 && t.clientX < innerWidth - 28 ? t : null;
}, {passive:true});
page.addEventListener('touchend', e => {
  const start = touch;
  touch = null;
  if (!start || !current || e.touches.length || !getSelection().isCollapsed) return;
  const dx = e.changedTouches[0].clientX - start.clientX;
  const dy = e.changedTouches[0].clientY - start.clientY;
  if (Math.abs(dx) > 75 && Math.abs(dx) > 3 * Math.abs(dy))
    $(dx > 0 ? 'a[rel=prev]' : 'a[rel=next]')?.click();
}, {passive:true});

window.addEventListener('hashchange',render);
document.addEventListener('bookready',focusPage,{once:true});
render();
