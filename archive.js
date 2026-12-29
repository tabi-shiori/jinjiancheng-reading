(function(){"use strict";
const $=id=>document.getElementById(id);
const data=window.ARCHIVE_INDEX||[];
const topics=window.ARCHIVE_TOPICS||{};
const shardYears=window.ARCHIVE_SHARD_YEARS||[];
const keys=['source','account','year','topic','tag'];
const filters=Object.fromEntries(keys.map(k=>[k,$('filter-'+k)]));
let page=1;const pageSize=24;let timer;
const search=$('search');const sort=$('sort');
const corpus=data.map(a=>({
  ...a,
  _search:[a.title,a.account,(a.tags||[]).join(' '),a.excerpt||''].join('\n').toLocaleLowerCase()
}));
const byId=new Map(corpus.map(a=>[a.id,a]));
const sourceNames={'website_html':'网站存档','drive_screenshot_pdf':'Drive 截图 PDF'};
const values={
  source:[...new Set(data.map(a=>a.source_kind||'website_html'))],
  account:[...new Set(data.map(a=>a.account_slug))],
  year:[...new Set(data.map(a=>a.date.slice(0,4)))].sort().reverse(),
  topic:[...new Set(data.flatMap(a=>a.topics||[]))],
  tag:[...new Set(data.flatMap(a=>a.tags||[]))].sort((a,b)=>a.localeCompare(b,'zh'))
};
const accountNames=Object.fromEntries(data.map(a=>[a.account_slug,a.account]));

let shardsStarted=false;
const loadedShards=new Set();
const failedShards=new Set();

window.__onArchiveShard=function(year,map){
  if(map&&typeof map==='object'){
    Object.keys(map).forEach(id=>{
      const item=byId.get(id);
      if(!item)return;
      const pair=map[id];
      item.body=pair[0]||'';
      item.comments=pair[1]||'';
      item._search=[item.title,item.account,(item.tags||[]).join(' '),item.body,item.comments].join('\n').toLocaleLowerCase();
    });
  }
  loadedShards.add(String(year));
  if(search&&search.value.trim())render();
};

function shardsDone(){
  return shardYears.length===0||(loadedShards.size+failedShards.size>=shardYears.length);
}

function ensureFullText(){
  if(shardsStarted||!shardYears.length)return;
  shardsStarted=true;
  const activeYear=filters.year?filters.year.value:'';
  const ordered=[];
  if(activeYear&&shardYears.includes(activeYear))ordered.push(activeYear);
  shardYears.forEach(y=>{if(!ordered.includes(y))ordered.push(y);});
  ordered.forEach(y=>{
    const s=document.createElement('script');
    s.src='search-shards/fulltext-'+encodeURIComponent(y)+'.js';
    s.async=true;
    s.onerror=()=>{
      failedShards.add(String(y));
      if(search&&search.value.trim())render();
    };
    document.head.appendChild(s);
  });
}

function readHash(){
  const p=new URLSearchParams(location.hash.slice(1));
  search.value=p.get('q')||'';
  keys.forEach(k=>{
    let v=p.get(k)||'';
    if(v&&!values[k].includes(v))values[k].push(v);
    filters[k].dataset.pending=v;
  });
  sort.value=p.get('sort')||'new';
  const requestedPage=Number(p.get('page')||1);
  page=Number.isFinite(requestedPage)?Math.max(1,Math.floor(requestedPage)):1;
  if(search.value.trim())ensureFullText();
}
function state(){
  return Object.fromEntries(keys.map(k=>[k,filters[k].dataset.pending!==undefined?filters[k].dataset.pending:filters[k].value]));
}
function match(a,s,skip){
  return keys.every(k=>!s[k]||k===skip||(k==='source'?(a.source_kind||'website_html')===s[k]:k==='account'?a.account_slug===s[k]:k==='year'?a.date.startsWith(s[k]):k==='topic'?(a.topics||[]).includes(s[k]):(a.tags||[]).includes(s[k])));
}
function node(tag,cls,text){
  let e=document.createElement(tag);
  if(cls)e.className=cls;
  if(text!==undefined)e.textContent=text;
  return e;
}
function marked(tag,cls,text,q){
  let e=node(tag,cls);
  if(!q){e.textContent=text;return e;}
  let l=text.toLocaleLowerCase(),pos=0,at;
  while((at=l.indexOf(q,pos))>=0){
    e.append(document.createTextNode(text.slice(pos,at)),node('mark','',text.slice(at,at+q.length)));
    pos=at+q.length;
    if(pos>=text.length)break;
  }
  e.append(document.createTextNode(text.slice(pos)));
  return e;
}
function saveHash(s,q){
  const p=new URLSearchParams();
  if(q)p.set('q',search.value.trim());
  keys.forEach(k=>{if(s[k])p.set(k,s[k])});
  if(sort.value==='old')p.set('sort','old');
  if(page>1)p.set('page',page);
  let h=p.toString();
  try{history.replaceState(null,'',location.pathname+(h?'#'+h:''));}catch(e){/* file:// may reject history */}
}
function render(){
  const q=search.value.trim().toLocaleLowerCase();
  const s=state();
  const found=corpus.filter(a=>!q||a._search.includes(q));
  keys.forEach(k=>{
    let base=found.filter(a=>match(a,s,k));
    let counts={};
    base.forEach(a=>{
      let vs=k==='source'?[a.source_kind||'website_html']:k==='account'?[a.account_slug]:k==='year'?[a.date.slice(0,4)]:k==='topic'?(a.topics||[]):a.tags||[];
      new Set(vs).forEach(v=>counts[v]=(counts[v]||0)+1);
    });
    let sel=filters[k];
    sel.replaceChildren(new Option('全部（'+base.length+'）',''));
    values[k].forEach(v=>{
      const label=k==='source'?sourceNames[v]||v:k==='account'?accountNames[v]||v:k==='topic'?topics[v]||v:v;
      let o=new Option(label+'（'+(counts[v]||0)+'）',v);
      o.disabled=!counts[v]&&s[k]!==v;
      sel.add(o);
    });
    sel.value=s[k]||'';
    delete sel.dataset.pending;
  });
  let results=found.filter(a=>match(a,s));
  results.sort((a,b)=>sort.value==='old'?a.date.localeCompare(b.date)||a.id.localeCompare(b.id):b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
  let pages=Math.max(1,Math.ceil(results.length/pageSize));
  page=Math.min(page,pages);
  const loadingSuffix=(q&&!shardsDone())?'（全文索引加载中…）':'';
  $('result-count').textContent='找到 '+results.length+' 篇 · 目录共 '+data.length+' 篇'+loadingSuffix;
  $('page-label').textContent=page+' / '+pages;
  $('previous-page').disabled=page<=1;
  $('next-page').disabled=page>=pages;
  const list=$('results');
  list.replaceChildren();
  results.slice((page-1)*pageSize,page*pageSize).forEach(a=>{
    let card=node('article','article-card');
    let meta=node('div','card-meta');
    meta.append(node('time','',a.date+(a.date_unverified?'（年月待核对）':'')),node('span','',a.account));
    meta.append(node('span','source-badge',sourceNames[a.source_kind]||'网站存档'));
    if(a.char_count)meta.append(node('span','',a.char_count.toLocaleString()+(a.source_kind==='drive_screenshot_pdf'?' OCR 字符':' 字')));
    if(a.source_kind==='drive_screenshot_pdf')meta.append(node('span','status','OCR待核对'));
    if(a.status!=='ok'&&a.status!=='ocr_unverified')meta.append(node('span','status',a.status==='metadata_only'?'仅目录':a.status==='images_incomplete'?'图片待补全':'解析待核对'));
    card.append(meta);
    let h=node('h2'),link=marked('a','',a.title,q);
    link.href=a.path;
    h.append(link);
    card.append(h);
    let text=a.body!==undefined?a.body:(a.excerpt||'');
    if(q){
      let at=text.toLocaleLowerCase().indexOf(q);
      if(at<0&&a.comments&&a.comments.toLocaleLowerCase().includes(q)){
        text='留言：'+a.comments;
        at=text.toLocaleLowerCase().indexOf(q);
      }
      if(at>=0)text=(at>32?'…':'')+text.slice(Math.max(0,at-32),at+110);
      else text=text.slice(0,115);
    }else{
      text=text.slice(0,115);
    }
    if(text){
      text=text.replace(/\s+/g,' ').trim();
      card.append(marked('p','excerpt',text+(text.length>=110?'…':''),q));
    }
    let chips=node('div','chips');
    (a.tags||[]).slice(0,7).forEach(t=>{
      let c=node('a','chip',t);
      c.href='#tag='+encodeURIComponent(t);
      c.addEventListener('click',e=>{e.preventDefault();filters.tag.value=t;page=1;render()});
      chips.append(c);
    });
    card.append(chips);
    list.append(card);
  });
  if(!results.length)list.append(node('p','empty',q&&!shardsDone()?'正在加载全文索引，请稍候…':'没有找到匹配文章。试试更短的关键词，或清除筛选。'));
  saveHash(s,q);
}
if(search){
  readHash();
  render();
  search.addEventListener('focus',ensureFullText);
  search.addEventListener('input',()=>{
    if(search.value.trim())ensureFullText();
    clearTimeout(timer);
    timer=setTimeout(()=>{page=1;render()},120);
  });
  keys.forEach(k=>filters[k].addEventListener('change',()=>{page=1;render()}));
  sort.addEventListener('change',()=>{page=1;render()});
  $('reset').addEventListener('click',()=>{search.value='';keys.forEach(k=>filters[k].value='');sort.value='new';page=1;render()});
  $('previous-page').addEventListener('click',()=>{page--;render();$('result-count').scrollIntoView({block:'start'})});
  $('next-page').addEventListener('click',()=>{page++;render();$('result-count').scrollIntoView({block:'start'})});
  window.addEventListener('hashchange',()=>{readHash();render()});
  document.addEventListener('keydown',e=>{
    if(e.key==='/'&&!['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)){
      e.preventDefault();
      search.focus();
    }
  });
}
})();
