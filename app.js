'use strict';
const $=s=>document.querySelector(s);
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const paths={
 home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 route:'M12 2l10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
 board:'M3 4h18v16H3zM8 8v8m4-8v4m4-4v6',
 lab:'M9 3h6m-5 0v7L4 19q-1 2 1.5 2h13q2.5 0 1.5-2l-6-9V3M7 15h10',
 folder:'M2 19V5a1 1 0 0 1 1-1h6l3 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1zM3 10h18',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
 search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5',
 menu:'M3 6h18M3 12h18M3 18h18',
 date:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16',
 target:'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l8-8M20 2v4h3',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 check:'M5 12l4 4 10-10',
 close:'M6 6l12 12M6 18L18 6',
 copy:'M9 9h12v12H9zM5 15H3V3h12v2',
 file:'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h6',
 seg:'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M7 12h10M12 7v10',
 plan:'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
 pulse:'M2 12h5l3-8 4 16 3-8h5'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
const nav={home:'研究全貌',route:'分块工作',board:'任务看板',lab:'实验记录',folder:'资料索引'};
const lanes={now:'现在做',next:'接下来做',later:'以后探索',done:'已完成'};
const T=DATA.tasks,S=DATA.tracks,D=DATA.docs;
const docs=new Map(D.map(d=>[d.id,d])),tasks=new Map(T.map(t=>[t.id,t]));
const list=k=>T.filter(t=>t.lane===k);
const panel=$('#panel'),lookup=$('#lookup');
const local=location.protocol==='file:';
const tag=k=>'<span class="tag '+k+'">'+(k==='done'?icon('check'):'')+lanes[k]+'</span>';
function ico(m){
 const [n,k]=({EsoSeg:[2,'seg'],EsoPlan:[1,'plan'],EsoSurv:[3,'pulse'],EsoSynth:[0,'route'],'数据':[4,'folder'],'联合训练':[2,'lab']})[m]||[0,'file'];
 return '<span class="ico m'+n+'">'+icon(k)+'</span>'
}
$('#menu').innerHTML=icon('menu');
$('#privacy').innerHTML=icon(local?'lock':'route');
$('.sidefoot span').textContent=local?'本地副本':'研究看板';
$('#find').innerHTML=icon('search')+'<span>搜索项目</span><kbd>⌘ K</kbd>';
const head=(title,link,text)=>'<div class="head"><h2>'+title+'</h2><a href="#'+link+'">'+text+'</a></div>';
const title=k=>'<div class="title"><h1>'+nav[k]+'</h1><span class="meta">'+icon('date')+'更新于 '+DATA.date.replaceAll('-','.')+'</span></div>';
const row=t=>'<button class="row" data-task="'+t.id+'">'+ico(t.module)+'<span class="grow"><h3>'+esc(t.title)+'</h3><div class="sub">'+esc(t.summary)+'</div></span><span class="sub">'+esc(t.module)+'</span>'+tag(t.lane)+'<time>'+t.date+'</time></button>';
const rows=arr=>'<div class="rows data">'+(arr.map(row).join('')||'<div class="empty">暂无记录</div>')+'</div>';
const byKey=id=>S.find(s=>s.key===id);
const selected=(k,t)=>t.track===k||t.related.includes(k);
const keysForMap={base:'folder',response:'seg',outcome:'pulse',options:'plan',compare:'route'};
function home(){

 const node=s=>`<a class="node ${s.key}" href="#route/${s.key}">
 <span class="role">${esc(s.role)}</span><h3>${icon(keysForMap[s.key])}${esc(s.name)}</h3><p>${esc(s.short)}</p></a>`;
 const action=t=>`<button class="row" data-task="${t.id}">${tag(t.lane)}<span class="grow">${esc(t.title)}</span><span class="sub">${esc(byKey(t.track).name)}</span></button>`;
 return `<section class="hero mission"><canvas aria-hidden="true"></canvas>
 <div class="eyebrow">食管癌数字孪生 · 研究目标</div>
 <h2>${esc(DATA.question)}</h2><p>${esc(DATA.goal)}</p></section>
 <section class="card overview">
 ${head('五块工作如何衔接','route','查看各块任务')}
 <div class="map"><i class="fork"></i><i class="join"></i><i class="bridge"></i>${S.map(node).join('')}</div>
 <p class="context">${esc(DATA.logic)}</p></section>
 <div class="grid priorities"><section class="card">${head('下一步怎么做','board','任务看板')}
 <div class="rows compact">${[...list('now'),...list('next')].map(action).join('')}</div></section>
 <section class="card why"><h2>现在能得出什么结论？</h2><p>${esc(DATA.finding)}</p><p>${esc(DATA.priority)}</p></section></div>`;
}
function route(key){
 const s=byKey(key)||S[0],rel=T.filter(t=>selected(s.key,t));
 const section=(label,content)=>'<section class="slice"><h3>'+label+'</h3>'+content+'</section>';
 const associated=(done)=>rel.filter(t=>(t.lane==='done')===done).map(t=>`<button class="row" data-task="${t.id}">${tag(t.lane)}<span class="grow">${esc(t.title)}</span><span class="sub">${esc(t.module)}</span></button>`).join('');
 const c=DATA.cohort;
 return tabs(S.map(x=>[x.key,x.name]),s.key)+
 `<section class="card track">
 <div class="trackTitle"><span class="role">${esc(s.role)}　/　${esc(s.tool)}</span><h2>${esc(s.question)}</h2></div>
 <div class="parts"><div>
 ${section('已有证据',`<p>${esc(s.progress)}</p>`)}
 ${section('当前问题',`<p>${esc(s.issue)}</p>`)}
 </div><div>${section('要做的事','<ol>'+s.steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>')}</div></div>
 <div class="result">${section('交付物','<p>'+esc(s.output)+'</p>')}${section('如何决定下一步','<p>'+esc(s.decision)+'</p>')}</div></section>
 <div class="grid rel"><section class="card"><div class="head"><h2>待办与验收条件</h2></div><div class="rows">${associated(false)||'<p>暂无待办</p>'}</div></section>
 <section class="card"><div class="head"><h2>已完成与证据</h2></div><div class="rows">${associated(true)||'<p>暂无完成记录</p>'}</div></section></div>
 <details class="card references"><summary>相关资料 · ${s.docs.length} 份</summary>${s.docs.map(id=>doc(docs.get(id))).join('')}</details>
 <p class="sub caution">共 ${c.reduce((a,b)=>a+b,0)} 人，训练 ${c[0]} 人、验证 ${c[1]} 人、内部留出 ${c[2]} 人。留出人群有历史模型接触。工作顺序与补充对照为建议，原研究设计见主计划。</p>`;
}
function tabs(values,key){
 return '<div class="tabs">'+values.map(([id,label,count])=>'<button data-filter="'+esc(id)+'" class="'+(id===key?'sel':'')+'" aria-pressed="'+(id===key)+'">'+esc(label)+(count==null?'':'<span>'+count+'</span>')+'</button>').join('')+'</div>'
}
const tile=t=>'<button class="tile card" data-task="'+t.id+'"><div class="pair">'+esc(byKey(t.track).name)+(t.date?'<time>'+t.date+'</time>':icon('file'))+'</div><div><h3>'+esc(t.title)+'</h3><p class="sub">'+esc(t.summary)+'</p></div></button>';
function board(key){
 const keys=Object.keys(lanes);
 return tabs([['all','全部',T.length],...keys.map(k=>[k,lanes[k],list(k).length])],key)+
 (key==='all'?'<div class="board">'+keys.map((k,i)=>'<section class="column"><div class="inline colhead"><i style="background:'+['#fc9a39','#5688e9','#98a9b9','#11b69c'][i]+'"></i>'+lanes[k]+'<span>'+list(k).length+'</span></div>'+list(k).map(tile).join('')+'</section>').join('')+'</div>':'<div class="board single">'+(list(key).map(tile).join('')||'<p>暂无任务</p>')+'</div>')
}
const filters=(arr,prop,key)=>tabs([['all','全部',arr.length],...[...new Set(arr.map(t=>t[prop]))].map(v=>[v,v,arr.filter(t=>t[prop]===v).length])],key);
function lab(key){
 const arr=list('done');
 return filters(arr,'module',key)+'<section class="card">'+rows(arr.filter(t=>key==='all'||t.module===key))+'</section>'
}
const doc=d=>'<button class="doc" data-doc="'+d.id+'">'+ico(d.group)+'<span class="grow"><h3>'+esc(d.title)+'</h3><div class="sub">'+esc(d.note)+'</div></span><span class="tag">'+esc(d.group)+'</span></button>';
function folder(key){
 return filters(D,'group',key)+'<section class="card rows">'+D.filter(d=>key==='all'||d.group===key).map(doc).join('')+'</section>'
}
let page,stack=[],textToCopy='';
function draw(){
 document.body.classList.remove('menu');
 panel.close();lookup.close();
 let [k,v='all']=location.hash.slice(1).split('/');
 if(!Object.hasOwn(nav,k)) k='home';
 page=k;
 $('nav').innerHTML=Object.entries(nav).map(([id,n],i)=>(i===0?'<label>研究工作</label>':i===3?'<label>研究资料</label>':'')+'<a href="#'+id+'" '+(k===id?'class="active" aria-current="page"':'')+'>'+icon(id)+n+'</a>').join('');
 $('#main').innerHTML=title(k)+({home,route,board,lab,folder})[k](decodeURIComponent(v));
 document.title=nav[k]+' · EsoTwin';
 if(k==='home'&&window.drawScan)window.drawScan();
 window.scrollTo(0,0)
}
const copyButton=(label,cls='')=>'<button class="copy '+cls+'" data-copy>'+icon('copy')+label+'</button>';
const docsFor=ids=>'<h3>相关资料</h3>'+ids.map(i=>doc(docs.get(i))).join('');
function detail(type,id,back=false){
 if(!back)stack.push([type,id]);
 let html='',label='';
 if(type==='task'){
 const t=tasks.get(id),done=t.lane==='done';
 label=done?'完成记录':'任务详情';
 textToCopy='请先读项目看板，推进「'+t.title+'」。'+t.detail+' 相关材料见 '+t.docs.map(i=>docs.get(i).path||docs.get(i).title).join('、')+'。结束后更新项目记录和网站，说明结论、证据与下一步。';
 html='<div class="pair">'+tag(t.lane)+'<span class="sub">'+esc(t.module)+'　'+t.date+'</span></div><h2>'+esc(t.title)+'</h2><p>'+esc(t.summary)+'</p>'+
 (t.metrics.length?'<div class="metrics">'+t.metrics.map(([k,v])=>'<div class="pair"><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></div>').join('')+'</div>':'')+
 '<a class="trackLink" href="#route/'+t.track+'">'+icon('route')+'所属工作 · '+esc(byKey(t.track).name)+'</a><h3>'+(done?'实验结论与限制':'验收条件')+'</h3><p>'+esc(t.detail)+'</p>'+(done?'':copyButton('复制给 Codex','primary'))+docsFor(t.docs)
 }else if(type==='stage'){
 panel.close();location.hash='route/'+id;return;
 }else{
 const d=docs.get(id);label='资料详情';textToCopy=d.path||d.title+' · '+d.note;
 html='<div class="tag">'+esc(d.group)+'</div><h2>'+esc(d.title)+'</h2><p>'+esc(d.note)+'</p>'+(local&&d.path?'<h3>项目内路径</h3><code class="path">'+esc(d.path)+'</code><div class="inline" style="gap:12px">'+copyButton('复制相对路径')+'<a class="copy primary" target="_blank" rel="noopener" href="../../../'+encodeURI(d.path)+'">打开原件</a></div>':copyButton('复制资料摘要'))+'<h3>关联记录</h3>'+(T.filter(t=>t.docs.includes(id)).map(t=>'<button data-task="'+t.id+'" class="row"><span class="grow">'+esc(t.title)+'</span>'+tag(t.lane)+'</button>').join('')||'<p>参见资料索引</p>')
 }
 panel.innerHTML='<div class="bar">'+(stack.length>1?'<button class="small" data-back>返回上一级</button>':'<strong>'+label+'</strong>')+'<button class="close" aria-label="关闭" data-close>'+icon('close')+'</button></div><div class="content">'+html+'</div>';
 if(!panel.open)panel.showModal();panel.scrollTop=0;panel.querySelector('[data-close]').focus({preventScroll:true})
}
function search(){
 if(panel.open||lookup.open)return;
 lookup.innerHTML='<div class="bar">'+icon('search')+'<input aria-label="搜索" placeholder="搜索任务、实验结论或资料" autocomplete="off"><button data-close aria-label="关闭">'+icon('close')+'</button></div><div id="results"></div>';
 lookup.showModal();
 const input=lookup.querySelector('input');
 input.oninput=()=>{
 const q=input.value.trim().toLowerCase();
 const found=[...T.map(t=>[t,'task',lanes[t.lane]]),...D.map(d=>[d,'doc',d.group]),...S.map(s=>[s,'stage','分块工作'])].filter(([x,k,n])=>(JSON.stringify(x)+n).toLowerCase().includes(q));
 $('#results').innerHTML=found.map(([x,k,n])=>'<button data-'+k+'="'+esc(x.id||x.key)+'" class="row"><div class="grow">'+esc(x.title||x.name)+'</div><span>'+esc(n)+'</span></button>').join('')||'<div class="empty">没有找到记录，试试模块名或指标名。</div>'
 };input.oninput();input.focus();
 input.onkeydown=e=>{if(e.key==='Enter')$('#results button')?.click()}
}
$('#menu').onclick=()=>document.body.classList.toggle('menu');
$('#shade').onclick=()=>document.body.classList.remove('menu');
$('#find').onclick=search;
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}if(e.key==='Escape')document.body.classList.remove('menu')});
document.addEventListener('click',async e=>{
 if(e.target.closest('.trackLink'))panel.close();
 if(e.target.closest('nav a'))document.body.classList.remove('menu');
 if(e.target instanceof HTMLDialogElement){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}
 let b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if('close'in d)return b.closest('dialog').close();
 if('filter'in d){location.hash=page+(d.filter==='all'?'':'/'+encodeURIComponent(d.filter));return}
 if('back'in d){stack.pop();return detail(...stack.at(-1),true)}
 if('copy'in d){
 try{await navigator.clipboard.writeText(textToCopy);b.textContent='已复制';setTimeout(()=>{b.innerHTML=icon('copy')+'再次复制'},1500)}
 catch{const a=document.createElement('textarea');a.value=textToCopy;a.style.width='100%';a.rows=5;b.replaceWith(a);a.select()}return}
 for(const type of ['task','doc','stage'])if(d[type]){
 if(!panel.open)stack=[];lookup.close();detail(type,d[type]);return}
});
window.addEventListener('hashchange',draw);draw();
