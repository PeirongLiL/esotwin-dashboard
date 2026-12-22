'use strict';
const $=q=>document.querySelector(q);
const el=(tag,cls,text)=>{
 const e=document.createElement(tag);
 if(cls)e.className=cls;
 if(text!=null)e.textContent=text;
 return e;
};
function btn(label,fn,cls=''){
 const b=el('button',cls,label);
 b.type='button';b.onclick=fn;
 return b;
}
const labels={now:'高',next:'中',later:'低'},levels=Object.keys(labels);
const docs=new Map(DATA.docs.map(d=>[d.id,d]));
const local=location.protocol==='file:';
const legacyKey='esotwin.dashboard.personal.v1',storageKey='esotwin.dashboard.personal.v2';
let prefs={categories:[],hide:false,dark:false},view='all',drafts=[];
function settings(x){
 return {categories:Array.isArray(x?.categories)?[...new Set(x.categories.filter(c=>typeof c==='string'&&c.trim()&&c.length<=80))]:[],hide:x?.hide===true,dark:x?.dark===true};
}

const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const base=new Map(DATA.tasks.map(t=>[t.id,{...t,children:[],level:t.lane==='done'?'next':t.lane,due:'',deleted:false,stamp:0}]));
let changes=new Map(),opened=new Set(),timer,editing,original,saveUnavailable=false;
const get=id=>({...base.get(id),...changes.get(id)});
const records=()=>[...new Set([...base.keys(),...changes.keys()])].filter(id=>!changes.get(id)?.purged).map(get);
const editor=$('#editor'),form=$('#form'),f=form.elements,manage=$('#manage'),ask=$('#ask');
const fields=['id','lane','title','level','date','due','detail','summary','metrics','module','docs','stamp','deleted','children'];
function validate(t){
 const children=t?.children??[];
 if(!Array.isArray(children)||!children.every(c=>c&&typeof c.id==='string'&&/^[-a-zA-Z0-9_]{1,100}$/.test(c.id)&&typeof c.title==='string'&&c.title.trim()&&c.title.length<=200&&typeof c.done==='boolean'&&typeof c.module==='string'&&c.module.length<=80)||new Set(children.map(c=>c.id)).size!==children.length)throw Error('子任务格式不正确');
 t={...t,children:children.map(({id,title,done,module})=>({id,title,done,module}))};
 const dateOK=d=>typeof d==='string'&&(!d||(/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d));
 if(!t||typeof t.id!=='string'||!/^[-a-zA-Z0-9_]{1,100}$/.test(t.id)||
 !levels.includes(t.level)||![t.level,'done'].includes(t.lane)||
 !dateOK(t.date)||!dateOK(t.due)||Boolean(t.date)!==(t.lane==='done')||
 typeof t.deleted!=='boolean'||!Number.isSafeInteger(t.stamp)||t.stamp<0||
 !['title','summary','module','detail'].every(k=>typeof t[k]==='string')||!t.title.trim()||
 t.title.length>200||t.summary.length>600||t.detail.length>30000||t.module.length>80||
 !Array.isArray(t.docs)||!t.docs.every(k=>typeof k==='string')||
 !Array.isArray(t.metrics)||!t.metrics.every(r=>Array.isArray(r)&&r.length===2&&r.every(v=>typeof v==='string')))throw Error('记录格式不正确');
 return Object.fromEntries(fields.map(k=>[k,t[k]]));
}
// Store only personal changes to existing records. Untouched fields follow the published version.
function patch(t){
 const b=base.get(t.id),full=validate(t);
 if(!b)return full;
 const state=['lane','level','date'];
 const changed=state.some(k=>full[k]!==b[k]);
 return Object.fromEntries(fields.filter(k=>k==='id'||(changed&&state.includes(k))||JSON.stringify(b[k])!==JSON.stringify(full[k])).map(k=>[k,full[k]]));
}
function read(){
 const raw=localStorage.getItem(storageKey);
 const data=raw===null?{entries:JSON.parse(localStorage.getItem(legacyKey)||'[]')}:JSON.parse(raw);
 prefs=settings(data.prefs);
 const arr=data.entries;
 return new Map(arr.map(p=>{
  if(p.purged)return [p.id,{id:p.id,deleted:true,purged:true}];
  const original=base.get(p.id)||p.previous;
  const t=validate({...original,...p});
  return [t.id,patch(t)];
 }));
}
function warn(message){
 $('#warning').textContent=message;
 $('#warning').hidden=!message;
}
function load(){
 try{changes=read();saveUnavailable=false;warn('')}
 catch{saveUnavailable=true;warn('无法读取此浏览器的记录。请检查网站存储权限，原数据未覆盖。')}
}
function save(transform){
 if(saveUnavailable){
  const dest=$('#categories').open?$('#catError'):editor.open?$('#formError'):manage.open?$('#fileError'):$('#warning');
  dest.textContent='浏览器存储不可用，改动未保存。请检查网站存储权限。';return false
 }
 try{
  const m=read();
  transform(m);
  const entries=[...m.values()].map(p=>base.has(p.id)&&!p.purged?{...p,previous:base.get(p.id)}:p);
  localStorage.setItem(storageKey,JSON.stringify({entries,prefs}));
  changes=m;warn('');return true;
 }catch(err){
  try{read()}catch{}
  const reason=err.message==='conflict'?'该记录已在其他窗口更改。请关闭编辑框后重新打开。':'未能保存，请检查浏览器存储权限或空间。';
  const field=$('#categories').open?$('#catError'):editor.open?$('#formError'):manage.open?$('#fileError'):null;
  if(field)field.textContent=reason;else warn(reason);
  return false;
 }
}
const equal=(a,b)=>fields.every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]));
function write(t,expected){
 return save(m=>{
  const prev={...base.get(t.id),...m.get(t.id)};
  if(expected&&!equal(prev,expected))throw Error('conflict');
  m.set(t.id,patch(t));
 });
}
function notice(text,undo){
 const box=$('#toast');clearTimeout(timer);
 box.replaceChildren(document.createTextNode(text));
 if(undo)box.append(btn('撤销',()=>{box.hidden=true;undo()}));
 box.hidden=false;
 timer=setTimeout(()=>box.hidden=true,undo?7500:2400);
}
function update(t,diff,message,keep=false){
 const u={...t,...diff,stamp:Date.now()};
 if(!write(u,t)){render();return false}
 if(!keep)opened.delete(t.id);render();
 notice(message,()=>{
  if(write(t,getSnapshot(u))){render();notice('已撤销')}
 });
 return true;
}
function getSnapshot(t){return {...base.get(t.id),...patch(t)}}
function toggle(t){
 const done=t.lane==='done';
 const finish=()=>update(t,{lane:done?t.level:'done',date:done?'':today(),children:done?t.children:t.children.map(c=>({...c,done:true}))},done?'已移回待完成':'已标记完成');
 if(!done&&t.children.some(c=>!c.done))confirmAction('同时完成剩余子任务？','还有 '+t.children.filter(c=>!c.done).length+' 项子任务未完成。','全部完成',finish,false);
 else finish();
}
function confirmAction(title,message,label,run,danger=true){
 $('#askTitle').textContent=title;$('#question').textContent=message;
 const yes=$('#yes');yes.textContent=label;yes.className=danger?'red primary':'primary';
 yes.onclick=()=>{ask.close();run()};
 ask.showModal();
}
function remove(t){
 confirmAction('删除这条记录？','「'+t.title+'」将移入回收站，原始实验文件不受影响。','移入回收站',()=>{
  if(update(t,{deleted:true},'已移入回收站')&&editor.open)editor.close();
 });
}
function detailsFor(t){
 const body=el('div','content');
 body.id='detail-'+t.id;
 body.append(checklist(t));
 if(t.summary)body.append(el('p','lead',t.summary));
 if(t.detail)body.append(el('p','',t.detail));

 if(t.metrics.length){
  const metrics=el('dl');
  for(const [label,value] of t.metrics){
   const row=el('div');
   row.append(el('dt','',label),el('dd','',value));metrics.append(row);
  }
  body.append(metrics);
 }
 if(t.docs.length){
  const sources=el('div','sources');
  sources.append(el('span','',t.lane==='done'?'实验依据':'相关资料'));
  for(const key of t.docs){
   const d=docs.get(key);if(!d)continue;
   if(local&&d.path){
    const link=el('a','',d.title);
    link.href="../../../"+d.path.split('/').map(encodeURIComponent).join('/');
    link.target='_blank';link.rel='noopener';sources.append(link);
   }else{
    const note=el('details','note');
    note.append(el('summary','',d.title),el('p','',d.note));sources.append(note);
   }
  }
  body.append(sources);
 }
 const ops=el('div','ops');
 ops.append(btn('编辑',()=>edit(t)),btn(t.lane==='done'?'标记未完成':'标记完成',()=>toggle(t)),btn('删除',()=>remove(t),'red'));

 body.append(ops);return body;
}
const paths={
 list:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
 check:'M4 12l5 5L20 6',clock:'M12 7v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 calendar:'M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3M7 3v4M17 3v4M3 10h18M8 15h2',
 edit:'m14 6 4 4M4 20l4-1L21 6l-4-4L4 15z',
 moon:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 tag:'M3 4v8l9 9 9-9-9-9H4zM8 8h.3',
 sub:'M5 4v14h5m-5-9h5m4 0h6m-6 9h6',
 search:'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
 plus:'M5 12h14M12 5v14',down:'M6 9l6 6 6-6',close:'m6 6 12 12M6 18 18 6',
 bar:'M5 19v-4M12 19V9m7 10V4'
};
function icon(key){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 p.setAttribute('d',paths[key]);svg.append(p);return svg;
}
function action(key,name,fn){
 const b=btn('',fn,'icon');b.setAttribute('aria-label',name);b.title=name;b.append(icon(key));return b
}
function labeled(label,name,checked,fn){
 const box=el('input');box.type='checkbox';box.checked=checked;
 box.setAttribute('aria-label',label+' · '+name);
 box.onchange=()=>{box.checked=checked;fn()};
 return box
}
function makeChild(title){return {id:crypto.randomUUID(),title,done:false,module:''}}
function childRow(c,change,editChild,del){
 const row=el('div','childrow'+(c.done?' struck':''));
 row.append(labeled(c.done?'重新打开子任务':'完成子任务',c.title,c.done,()=>change({...c,done:!c.done})),btn(c.title,editChild,'childname'));
 if(c.module)row.append(badge(c.module));
 row.append(action('edit','编辑子任务 · '+c.title,editChild),action('close','删除子任务 · '+c.title,del));
 return row;
}
function openChild(c,callback){
 const dialog=$('#child'),cf=$('#childForm');
 cf.elements.nameText.value=c.title;cf.elements.group.value=c.module;
 cf.onsubmit=e=>{
  e.preventDefault();const title=cf.elements.nameText.value.trim();
  if(!title){cf.elements.nameText.focus();return}
  dialog.close();callback({...c,title,module:cf.elements.group.value.trim()})
 };
 dialog.showModal();cf.elements.nameText.focus()
}
function drawDrafts(){
 const holder=$('#drafts');holder.replaceChildren();
 drafts.forEach((c,i)=>{
  const change=item=>{drafts[i]=item;if(!item.done&&c.done){f.completed.checked=false;dateBox()}drawDrafts()};
  holder.append(childRow(c,change,()=>openChild(c,change),()=>{drafts.splice(i,1);drawDrafts()}))
 });
}
function addDraft(){
 const input=$('#draft'),val=input.value.trim();
 if(val){drafts.push(makeChild(val));input.value='';f.completed.checked=false;dateBox();drawDrafts()}
 input.focus();
}
$('#addDraft').onclick=addDraft;
$('#draft').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();addDraft()}};
function checklist(t){
 const list=el('div','checks'),n=t.children.filter(c=>c.done).length;
 list.append(el('strong','',t.children.length?'子任务  '+n+' / '+t.children.length:'子任务'));
 const saveKids=(children,msg)=>{
  const reopen=t.lane==='done'&&children.some(c=>!c.done);
  return update(t,{children,...(reopen?{lane:t.level,date:''}:{})},reopen?'主任务已移回待完成':msg,true)
 };
 for(const c of t.children){
  const change=next=>saveKids(t.children.map(k=>k.id===c.id?next:k),'子任务已更新');
  list.append(childRow(c,change,()=>openChild(c,change),()=>saveKids(t.children.filter(k=>k.id!==c.id),'已删除子任务')));
 }
 const entry=el('form','entry'),input=el('input');
 input.placeholder='添加子任务，按回车保存';input.maxLength=200;input.required=true;
 input.setAttribute('aria-label','添加子任务 · '+t.title);
 const add=el('button','','＋ 添加');entry.append(input,add);
 entry.onsubmit=e=>{
  e.preventDefault();const title=input.value.trim();
  if(title&&saveKids([...t.children,makeChild(title)],'已添加子任务')){
   document.getElementById('detail-'+t.id)?.querySelector('.entry input')?.focus()
  }
 };
 list.append(entry);return list;
}
const usedCats=t=>[t.module,...t.children.map(c=>c.module)].filter(Boolean);
const names=()=>[...new Set([...prefs.categories,...records().filter(t=>!t.deleted&&(!prefs.hide||!isPreset(t))).flatMap(usedCats)])].sort((a,b)=>a.localeCompare(b,'zh'));
function categoriesUI(){
 const filter=$('#category'),value=filter.value,items=names();
 filter.replaceChildren(new Option('全部分类',''),...items.map(v=>new Option(v,v)));
 if(items.includes(value))filter.value=value;
 $('#groups').replaceChildren(...items.map(v=>new Option(v,v)));
}
function setPref(fn){if(save(()=>fn(prefs))){render();return true}return false}
function manageCats(){
 const holder=$('#catList');holder.replaceChildren();
 const all=records();
 for(const name of names()){
  const row=el('div','catrow'),input=el('input');input.value=name;input.maxLength=80;input.setAttribute('aria-label','分类名称 · '+name);
  const targets=all.filter(t=>(!prefs.hide||!isPreset(t))&&usedCats(t).includes(name));
  const change=next=>{
   if(next===name)return;
   if(next&&names().includes(next)){$('#catError').textContent='已有同名分类';return}
   if(save(m=>{
    for(const t of targets){
     if(!equal({...base.get(t.id),...m.get(t.id)},t))throw Error('conflict');
     m.set(t.id,patch({...t,module:t.module===name?next:t.module,children:t.children.map(c=>c.module===name?{...c,module:next}:c)}))
    }
    prefs.categories=prefs.categories.filter(v=>v!==name);
    if(next)prefs.categories.push(next);
   })){
    const follow=$('#category').value===name;categoriesUI();if(follow)$('#category').value=next;
    $('#catError').textContent='';render();manageCats()
   }else $('#catError').textContent='更新失败，请关闭并重新打开分类管理。'
  };
  const rename=()=>{if(input.value.trim())change(input.value.trim())};
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)rename()};
  row.append(input,el('small','',targets.length+' 项'),btn('改名',rename),btn('删除',()=>confirmAction('删除分类？','删除「'+name+'」后保留所有任务和子任务，只移除该分类。','删除分类',()=>change('')),'red'));
  holder.append(row)
 }
}
$('#cats').prepend(icon('tag'));
$('#cats').onclick=()=>{$('#catError').textContent='';$('#catForm').reset();manageCats();$('#categories').showModal()};
$('#catForm').onsubmit=e=>{
 e.preventDefault();const input=$('#catForm input'),v=input.value.trim();
 if(!v||names().includes(v)){$('#catError').textContent='请填写不重复的分类名称';return}
 if(setPref(p=>p.categories.push(v))){$('#catError').textContent='';input.value='';manageCats()}
};
function badge(name){
 const b=el('span','badge category',name);
 b.dataset.color=String([...name].reduce((a,v)=>a+v.codePointAt(0),0)%5);b.prepend(icon('tag'));b.title=name;return b;
}
function taskMenu(t){
 const wrap=el('div','menuwrap'),trigger=btn('•••',()=>toggleMenu(menu.hidden),'icon dots'),menu=el('div','menu');
 trigger.title='任务操作';trigger.setAttribute('aria-label','任务操作 · '+t.title);
 function toggleMenu(open){
  closeMenus();menu.hidden=!open;trigger.setAttribute('aria-expanded',String(open))
 }
 menu.hidden=true;
 const priority=el('select');priority.setAttribute('aria-label','更改优先级');
 priority.append(...levels.map(k=>new Option(labels[k]+'优先级',k)));
 priority.value=t.level;
 priority.onchange=()=>update(t,{level:priority.value,lane:t.lane==='done'?'done':priority.value},'已更新优先级',true);
 const group=el('select');group.setAttribute('aria-label','更改分类');
 group.append(new Option('未分类',''),...names().map(v=>new Option(v,v)));
 group.value=t.module;
 group.onchange=()=>update(t,{module:group.value},'已更新分类',true);
 menu.append(priority,group,btn('添加子任务',()=>{
  toggleMenu(false);opened.add(t.id);render();
  document.getElementById('detail-'+t.id)?.querySelector('.entry input')?.focus()
 }),btn('删除任务',()=>{toggleMenu(false);remove(t)},'red'));
 wrap.append(trigger,menu);return wrap;
}
function closeMenus(){
 document.querySelectorAll('.menu:not([hidden])').forEach(menu=>{
  menu.hidden=true;menu.previousElementSibling.setAttribute('aria-expanded','false')
 })
}
document.addEventListener('click',e=>{if(!e.target.closest('.menuwrap'))closeMenus()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenus()});
function record(t){
 const done=t.lane==='done',item=el('article','record '+t.lane),line=el('div','row');
 item.id='item-'+t.id;
 const tick=labeled(done?'标记未完成':'标记完成',t.title,done,()=>toggle(t));
 const body=detailsFor(t),center=el('div','center');
 function expand(){
  const open=opened.has(t.id);item.classList.toggle('expanded',open);head.setAttribute('aria-expanded',String(open));body.hidden=!open;
 }
 function unfold(){
  if(opened.has(t.id))opened.delete(t.id);else opened.add(t.id);
  expand()
 }
 const head=btn(t.title,unfold,'moretitle');head.setAttribute('aria-controls',body.id);
 center.append(head);
 if(t.summary)center.append(btn(t.summary,unfold,'summary'));
 const meta=el('div','badges'),priority=btn(labels[t.level]+'优先级',()=>edit(t),'badge '+t.level);
 priority.prepend(icon('bar'));meta.append(priority);
 if(t.module){
  const cat=btn('',()=>{$('#category').value=t.module;render()},'cat');
  cat.title='筛选该分类';cat.append(badge(t.module));meta.append(cat)
 }
 if(done||t.due){
  const d=done?t.date:t.due;
  const date=el('time',done?'finished':d<today()?'late':'',(done?'已完成 · ':d===today()?'今天截止':d<today()?'已逾期 · ':'')+(done||d!==today()?d.replaceAll('-','.'):''));
  date.dateTime=d;date.prepend(icon(done?'check':'calendar'));meta.append(date)
 }
 const n=t.children.length,count=t.children.filter(c=>c.done).length;
 const sub=btn(n?count+' / '+n+' 子任务':'子任务',()=>{
  opened.add(t.id);expand();if(!n)body.querySelector('.entry input').focus()
 },'sub');
 sub.prepend(icon(n?'sub':'plus'));sub.setAttribute('aria-label','子任务 · '+t.title);
 if(n){const bar=el('progress');bar.max=n;bar.value=count;sub.append(bar)}
 meta.append(sub);center.append(meta);
 const controls=el('div','controls');
 controls.append(action('edit','编辑 · '+t.title,()=>edit(t)),taskMenu(t));
 line.append(tick,center,controls);item.append(line,body);expand();return item;
}
function isPreset(t){return base.has(t.id)&&!t.stamp&&!t.children.length}
function dashboard(list){
 const now=today(),done=list.filter(t=>t.lane==='done').length,count=list.length,late=list.filter(t=>t.lane!=='done'&&t.due&&t.due<now).length;
 const current=list.filter(t=>t.lane!=='done'&&t.due===now).length;
 const percent=count?Math.round(done*100/count):0;
 $('#seeds').textContent=prefs.hide?'显示预置任务':'隐藏预置任务';
 $('#seeds').title='只隐藏未修改的初始记录，随时可以恢复';
 $('#dateText').textContent=new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'}).replace('星期','  星期');
 if(late)$('#dateText').append(el('span','late','  ·  '+late+' 项逾期'));
 $('#ratio').textContent=percent+'%';$('.progress progress').value=percent;
 $('#stats').replaceChildren(...[
  ['all','list','全部任务',count],['done','check','已完成',done],['pending','clock','待完成',count-done],['today','calendar','今日到期',current]
 ].map(([k,path,title,n])=>{
  const b=btn('',()=>{resetFilter();view=k;render()},k);
  b.append(icon(path),el('b','',String(n)),el('span','',title));return b
 }));
 const views={all:'全部',today:'今天',upcoming:'即将到期',done:'已完成'};
 if(view==='pending')views.pending='待完成';
 $('#tabs').replaceChildren(...Object.entries(views).map(([k,label])=>{
  const b=btn(label,()=>{view=k;render()});
  b.setAttribute('aria-pressed',String(view===k));b.append(el('small','',list.filter(t=>matches(t,k)).length));return b
 }));
}
function matches(t,k){
 if(k==='all')return true;
 if(t.lane==='done')return k==='done';
 if(k==='pending')return true;
 return t.due&&(k==='today'?t.due<=today():k==='upcoming'&&t.due>today())
}
function render(){
 document.documentElement.classList.toggle('dark',prefs.dark);
 $('#theme').replaceChildren(icon(prefs.dark?'sun':'moon'));
 categoriesUI();
 const list=records().filter(t=>!t.deleted&&(!prefs.hide||!isPreset(t)));
 dashboard(list);
 const terms=$('#search').value.trim().toLowerCase().split(/\s+/),filter=$('#filter').value,category=$('#category').value,sort=$('#sort').value;
 const active=list.filter(t=>{
  const text=[t.title,t.summary,t.detail,...usedCats(t),...t.children.map(c=>c.title),...t.metrics.flat()].join(' ').toLowerCase();
  return matches(t,view)&&(!filter||filter===t.level)&&(!category||usedCats(t).includes(category))&&terms.every(q=>text.includes(q))
 });
 for(const id of ['todo','done']){
  const section=$('#'+id),done=id==='done';
  const rows=active.filter(t=>(t.lane==='done')===done).sort((a,b)=>{
   if(sort==='alpha')return a.title.localeCompare(b.title,'zh');
   if(sort==='recent')return b.stamp-a.stamp;
   if(sort==='date')return (a.due||'9999').localeCompare(b.due||'9999');
   return done?b.date.localeCompare(a.date):levels.indexOf(a.level)-levels.indexOf(b.level)
  });
  section.hidden=!rows.length;
  section.querySelector('h2 span').textContent=rows.length;
  section.querySelector('.items').replaceChildren(...rows.map(record))
 }
 $('#results').replaceChildren();
 if(category||terms[0]||filter)$('#results').append(el('span','',active.length+' 个匹配任务'),btn('清除筛选',()=>{resetFilter();render()}));
 $('#empty').hidden=!!active.length;
 if(!active.length){
  $('#empty h2').textContent=list.length?'没有匹配的任务':'从第一项任务开始';
  $('#empty button').textContent=list.length?'返回全部任务':'＋ 新建任务';
  $('#empty button').onclick=()=>{if(list.length){resetFilter();render()}else edit(null)}
 }
 if(manage.open)showTrash()
}
function resetFilter(){view='all';$('#filter').value='';$('#category').value='';$('#search').value=''}
$('#category').onchange=$('#sort').onchange=render;
$('#seeds').onclick=()=>{resetFilter();setPref(p=>p.hide=!p.hide)};
$('#theme').onclick=()=>setPref(p=>p.dark=!p.dark);
$('.search').prepend(icon('search'));
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||e.isComposing)return;
 if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.target.matches('input,textarea,select')){e.preventDefault();$('#search').focus()}
 if(e.key==='Escape'&&e.target===$('#search')){$('#search').value='';render()}
});
function dateBox(){
 const done=f.completed.checked;
 $('#dateBox').hidden=!done;f.finished.disabled=!done;f.finished.required=done;
 if(done&&!f.finished.value)f.finished.value=today();
}
function edit(t){
 drafts=(t?.children||[]).map(c=>({...c}));
 editing=t?.id||'';original=t;
 form.reset();$('#formError').textContent='';$('#extra').open=false;
 $('#formTitle').textContent=t?'编辑任务':'新建任务';$('#remove').hidden=!t;
 for(const k of ['title','summary','module','detail','due'])f.namedItem(k).value=t?.[k]||'';
 if(!t)f.module.value=$('#category').value;
 drawDrafts();
 f.level.value=t?.level||$('#filter').value||'next';
 f.completed.checked=t?.lane==='done';f.finished.value=t?.date||today();dateBox();
 f.metrics.value=(t?.metrics||[]).map(([k,v])=>k+' = '+v).join('\n');
 $('#docOptions').replaceChildren(...DATA.docs.map(d=>{
  const label=el('label'),input=el('input');input.type='checkbox';input.value=d.id;input.checked=t?.docs.includes(d.id)||false;
  label.append(input,document.createTextNode(d.title));return label;
 }));
 editor.showModal();editor.scrollTop=0;f.namedItem('title').focus();
}
form.onsubmit=e=>{
 e.preventDefault();const title=f.namedItem('title').value.trim();
 if(!title){$('#formError').textContent='请输入标题';f.namedItem('title').focus();return}
 const metrics=[];
 for(const line of f.metrics.value.split('\n').filter(s=>s.trim())){
  const i=line.indexOf('=');
  if(i<=0||!line.slice(i+1).trim()||!line.slice(0,i).trim()){
   $('#extra').open=true;$('#formError').textContent='请按「指标 = 数值」填写，每行一项';f.metrics.focus();return
  }
  metrics.push([line.slice(0,i).trim(),line.slice(i+1).trim()]);
 }
 const done=f.completed.checked;
 if($('#draft').value.trim()){addDraft();f.completed.checked=done;dateBox()}
 const t={id:editing||'user-'+crypto.randomUUID(),title,level:f.level.value,lane:done?'done':f.level.value,
  summary:f.summary.value.trim(),detail:f.detail.value.trim(),module:f.module.value.trim(),due:f.due.value,
  children:drafts,metrics,docs:[...document.querySelectorAll('#docOptions input:checked')].map(x=>x.value),date:done?f.finished.value:'',stamp:Date.now(),deleted:false};
 function commit(){
  if(!write(t,original))return;
  editor.close();resetFilter();render();
  document.getElementById('item-'+t.id)?.scrollIntoView({block:'nearest'});
  notice(editing?'更改已保存':'已新建任务');
 }
 if(done&&drafts.some(c=>!c.done))confirmAction('同时完成剩余子任务？','保存后，这些子任务也将标记为完成。','全部完成',()=>{t.children=drafts.map(c=>({...c,done:true}));commit()},false);
 else commit();
};
f.completed.onchange=dateBox;
$('#remove').onclick=()=>remove(original);
$('#new').onclick=()=>edit(null);
$('#search').oninput=render;$('#filter').onchange=render;
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
function showTrash(){
 const trash=$('#trash');trash.replaceChildren();
 for(const t of records().filter(t=>t.deleted).sort((a,b)=>b.stamp-a.stamp)){
  const row=el('div','trashrow');
  row.append(el('span','',t.title),btn('恢复',()=>{
   if(write({...t,deleted:false,stamp:Date.now()},t)){resetFilter();render();manage.close();notice('已恢复记录')}
  }),btn('彻底删除',()=>confirmAction('彻底删除？','「'+t.title+'」将从本浏览器的回收站移除，无法撤销。','彻底删除',()=>{
   if(save(m=>{
    if(!equal({...base.get(t.id),...m.get(t.id)},t))throw Error('conflict');
    if(base.has(t.id))m.set(t.id,{id:t.id,deleted:true,purged:true});
    else m.delete(t.id);
   })){clearTimeout(timer);$('#toast').hidden=true;render()}
  }),'red'));
  trash.append(row);
 }
 if(!trash.childElementCount)trash.append(el('p','empty','回收站是空的'));
}
$('#more').onclick=$('#storage').onclick=()=>{$('#fileError').textContent='';showTrash();manage.showModal()};
$('#export').onclick=()=>{
 const data={type:'esotwin-personal',version:2,prefs,exported:new Date().toISOString(),records:records().map(validate),hidden:[...changes.values()].filter(t=>t.purged).map(t=>t.id)};
 const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
 const link=el('a');link.href=URL.createObjectURL(blob);link.download='EsoTwin-工作记录-'+today()+'.json';
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),8000);
};
$('#import').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 e.target.value='';$('#fileError').textContent='';
 try{
  if(file.size>16000000)throw Error();
  const payload=JSON.parse(await file.text());
  if(payload.type!=='esotwin-personal'||![1,2].includes(payload.version)||!Array.isArray(payload.hidden))throw Error();
  const incoming=payload.records.map(validate);
  if(new Set(incoming.map(t=>t.id)).size!==incoming.length)throw Error();
  const matching=incoming.filter(t=>get(t.id).id).length;
  confirmAction('合并备份？','共 '+incoming.length+' 条记录，含回收站。将更新 '+matching+' 条同编号记录，保留当前浏览器独有的记录，并恢复备份中的预置任务显示设置。','合并',()=>{
   if(save(m=>{
    if(payload.version===2){const other=settings(payload.prefs);prefs.categories=[...new Set([...prefs.categories,...other.categories])];prefs.hide=other.hide}
    for(const t of incoming)m.set(t.id,patch(t));
    for(const id of payload.hidden)if(base.has(id)&&!m.has(id))m.set(id,{id,deleted:true,purged:true});
   })){manage.close();resetFilter();render();notice('已导入备份')}
  },false)
 }catch{$('#fileError').textContent='请选择有效的 EsoTwin 备份文件（16 MB 以内）'}
};
window.addEventListener('storage',e=>{if(!e.key||e.key===storageKey||e.key===legacyKey){load();render()}});
function jump(){
 const id=location.hash.slice(1),node=document.getElementById(id);
 if(node?.matches('article.record')){opened.add(id.slice(5));render();document.getElementById(id).scrollIntoView({block:'start'})}
}
window.addEventListener('hashchange',jump);
load();render();jump();
