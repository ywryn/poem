'use strict';

(() => {
  const sheet = $('#share-sheet');
  const poster = $('#poster');
  const hint = $('#share-hint');
  const saveImage = $('#download');
  const sendImage = $('#native-share');
  const copy = $('#copy-link');
  const manual = $('#manual-copy');
  const offline = location.protocol === 'file:';
  const local = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const wechat = /MicroMessenger/i.test(navigator.userAgent);
  let request = 0;

  function linkFor(p) {
    return new URL(p?'p/'+p.id.replace('/','-')+'.html':'./',location.href).href;
  }

  function metadata(p) {
    const title = p ? (p.section && p.id!=='opening' ? p.section : p.title)+' · 任太刚《落叶缤纷》' : '落叶缤纷 · 任太刚诗集';
    const desc = p ? p.text.trim().replace(/\s+/g,' ').slice(0,76) : '清风伴我走天涯，牵手落叶吐芳华。';
    const imgUrl = new URL('images/thumb-'+(p?.volume || 2)+'.jpg',location.href).href;
    return {title,desc,link:linkFor(p),imgUrl};
  }

  // Browsers can read the active document, while link scanners use the static HTML in p/.
  function updatePreview() {
    if (offline) return;
    const {title,desc,link,imgUrl} = metadata(current);
    const tags = {title,description:desc,url:link,image:imgUrl,type:current?'article':'website'};
    for (const [key,value] of Object.entries(tags)) {
      const tag = $('meta[property="og:'+key+'"]');
      if (tag) tag.content = value;
    }
    const image = $('link[rel="image_src"]');
    if (image) image.href = imgUrl;
    const twitter = $('meta[name="twitter:image"]');
    if (twitter) twitter.content = imgUrl;
    const icon = $('link[rel="apple-touch-icon"]');
    if (icon) icon.href = 'images/touch-'+(current?.volume || 2)+'.png';
  }
  updatePreview();
  window.addEventListener('hashchange',updatePreview);

  // Only a configured WeChat webview contacts the SDK and the site's signing service.
  async function enableWeChat() {
    const endpoint = new URL(wechatSigner,location.href);
    if (endpoint.protocol !== 'https:') return;
    endpoint.searchParams.set('url',location.href.split('#')[0]);
    const response = await fetch(endpoint, {cache:'no-store'});
    if (!response.ok) throw new Error('微信签名服务不可用');
    const {appId,timestamp,nonceStr,signature} = await response.json();
    if (!window.wx) await new Promise((resolve,reject)=>{
      const sdk = document.createElement('script');
      sdk.src = 'https://res.wx.qq.com/open/js/jweixin-1.6.0.js';
      sdk.onload = resolve;
      sdk.onerror = reject;
      document.head.append(sdk);
    });
    const wx = window.wx;
    function update() {
      const {title,desc,link,imgUrl} = metadata(current);
      wx.updateAppMessageShareData({title,desc,link,imgUrl});
      wx.updateTimelineShareData({title,link,imgUrl});
    }
    wx.config({appId,timestamp,nonceStr,signature,jsApiList:['updateAppMessageShareData','updateTimelineShareData']});
    wx.ready(()=>{
      update();
      window.addEventListener('hashchange',update);
    });
    wx.error(()=>console.warn('微信分享配置未通过，仍可分享诗笺。'));
  }
  if (wechatSigner && !offline) enableWeChat().catch(()=>console.warn('微信分享接口未加载，仍可分享诗笺。'));

  function asset(src) {
    const image = new Image();
    return new Promise(resolve => {
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = src;
    });
  }

  function drawCode(ctx, link) {
    const code = qrcode(0, 'M');
    code.addData(link);
    code.make();
    const count = code.getModuleCount();
    const cell = Math.floor(220 / (count + 8));
    const offset = Math.round(110 - count * cell / 2);
    ctx.fillStyle = '#fffcf4';
    ctx.fillRect(73, 970, 220, 220);
    ctx.fillStyle = '#26221c';
    for (let y=0; y<count; y++) for (let x=0; x<count; x++) {
      if (code.isDark(y,x)) ctx.fillRect(73+offset+x*cell,970+offset+y*cell,cell,cell);
    }
  }

  // Keep the original line breaks. A prose excerpt ends at the last complete phrase when possible.
  function excerpt(text, limit, rows) {
    const lines = [];
    for (const line of text.trim().split(/\n+/)) {
      const chars = [...line.trim()];
      while (chars.length && lines.length <= rows) {
        const count = chars.length > limit && chars.length < limit+5 ? Math.ceil(chars.length/2) : limit;
        const chunk = chars.splice(0,count);
        if (/^[，。！？；、：”）]/.test(chars[0])) chunk.push(chars.shift());
        lines.push(chunk.join(''));
      }
      if (lines.length > rows) break;
    }
    if (lines.length <= rows) return {lines, cut:false};
    lines.length = rows;
    const tail = lines[rows-1];
    const last = Math.max(...[...'。！？；'].map(c => tail.lastIndexOf(c)));
    lines[rows-1] = last >= 0 ? tail.slice(0,last+1) : tail.slice(0,limit-1).replace(/[，、：]$/,'')+'…';
    return {lines, cut:true};
  }

  async function draw(p, link) {
    // Drawing local file images can make a canvas non-exportable. Keep a text edition for file://.
    const [painting,seal] = await Promise.all([
      offline ? null : asset('images/volumes.webp'),
      offline ? null : asset('images/ren.svg'),
      document.fonts?.load('80px Brush'), document.fonts?.load('48px WenKai')
    ]);
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 1320;
    const ctx = canvas.getContext('2d');
    const volume = p.volume || 2;
    const ink = '#30271e', red = '#9d3b25', gold = '#926e47';
    const paper = ctx.createLinearGradient(0,0,800,1320);
    paper.addColorStop(0,'#fffdf5');
    paper.addColorStop(1,['#f6edd9','#f9eddf','#eff1df'][volume-1]);
    ctx.fillStyle = paper;
    ctx.fillRect(0,0,960,1320);
    const short = p.text.trim().split(/\n+/).every(s=>s.length<=12);
    const {lines,cut} = excerpt(p.text,short?12:16,short?6:5);
    const gap = short?78:76;
    const top = 566-(lines.length-1)*gap/2;
    if (painting) {
      const w = painting.width/3;
      const side = Math.min(555,1260-(top+(lines.length-1)*gap+58));
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(painting,(volume-1)*w,0,w,painting.height,906-side,1260-side,side,side);
      ctx.restore();
    }
    ctx.strokeStyle = '#ad8c60';
    ctx.lineWidth = 2;
    ctx.strokeRect(30,30,900,1260);
    ctx.lineWidth = 1;
    ctx.strokeRect(39,39,882,1242);
    function write(s,x,y,px,color=ink,font='WenKai',max=790) {
      ctx.font = px+'px '+font+', "Kaiti SC", KaiTi, serif';
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s,x,y,max);
    }
    const heading = (p.volume ? label(p) : p.section) + (cut?'　节选':'');
    write('落叶缤纷　·　'+heading,480,117,32,red);
    write(p.title,480,232,Math.min(94,Math.floor(770/p.title.length)),ink,'Brush');
    write('任 太 刚',seal?453:480,309,35,gold,'Brush');
    if (seal) ctx.drawImage(seal,548,285,46,46);
    lines.forEach((s,i)=>write(s,480,top+i*gap,short?55:43));
    if (link) {
      drawCode(ctx,link);
      write(p.id==='home'?'长按识码读诗集':'长按识码读原文',183,1220,26,gold);
    } else {
      write('落叶缤纷',480,1130,55,red,'Brush');
      write('任太刚诗文散记',480,1210,30,gold);
    }
    return canvas;
  }

  async function present(poem) {
    const id = ++request;
    const p = poem || {...byID('cover'),id:'home',section:'封面诗'};
    const link = offline ? '' : linkFor(poem);
    $('#share-heading').textContent = poem?'分享诗笺':'分享诗集';
    poster.hidden = saveImage.hidden = sendImage.hidden = manual.hidden = true;
    copy.hidden = !link;
    hint.textContent = '正在排印诗笺…';
    sheet.showModal();
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(link);
        if (request === id) hint.textContent = local?'已复制本机预览地址，仅本机可打开。':'链接已复制，可粘贴到微信。';
      } catch {
        if (request !== id) return;
        manual.value = link;
        manual.hidden = false;
        manual.focus();
        manual.select();
        hint.textContent = '请长按下方链接复制。';
      }
    };
    try {
      const canvas = await draw(p,link);
      if (id !== request) return;
      poster.alt = p.title+' · 任太刚诗笺';
      poster.src = canvas.toDataURL('image/png');
      poster.hidden = false;
      saveImage.download = p.title+' · 任太刚.png';
      saveImage.href = poster.src;
      saveImage.hidden = false;
      hint.textContent = offline?'本地文件仅生成无二维码诗笺。':local?'本机预览，链接和二维码仅本机可打开。'
        : wechat?'长按诗笺，发送给朋友或保存图片。':'保存诗笺发到微信，长按识别二维码即可阅读。';
      if (navigator.canShare && navigator.share && window.File) {
        canvas.toBlob(blob => {
          if (!blob || id !== request) return;
          const files = [new File([blob],saveImage.download,{type:blob.type})];
          if (!navigator.canShare({files})) return;
          sendImage.hidden = false;
          sendImage.onclick = async () => {
            try { await navigator.share({files}); }
            catch (error) {
              if (error.name !== 'AbortError') hint.textContent='请长按诗笺保存，再发给朋友。';
            }
          };
        },'image/png');
      }
    } catch {
      hint.textContent = link?'诗笺生成失败，请复制链接分享。':'诗笺生成失败，请使用浏览器打开网站重试。';
    }
  }
  document.addEventListener('click',e=>{
    if (e.target.closest('[data-share]')) present(current);
  });
  $('#dismiss').onclick = ()=>sheet.close();
  sheet.onclose = ()=>{
    request++;
    poster.removeAttribute('src');
    saveImage.removeAttribute('href');
    sendImage.onclick = null;
  };
})();
