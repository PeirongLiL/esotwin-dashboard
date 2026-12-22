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
const storageKey='esotwin.dashboard.personal.v1';
const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const base=new Map(DATA.tasks.map(t=>[t.id,{...t,level:t.lane==='done'?'next':t.lane,due:'',deleted:false,stamp:0}]));
let changes=new Map(),opened=new Set(),timer,editing,original,saveUnavailable=false;
const get=id=>({...base.get(id),...changes.get(id)});
const records=()=>[...new Set([...base.keys(),...changes.keys()])].filter(id=>!changes.get(id)?.purged).map(get);
const editor=$('#editor'),form=$('#form'),f=form.elements,manage=$('#manage'),ask=$('#ask');
const fields=['id','lane','title','level','date','due','detail','summary','metrics','module','docs','stamp','deleted'];
function validate(t){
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
 if(raw===null)return new Map();
 const arr=JSON.parse(raw);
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
  const dest=editor.open?$('#formError'):manage.open?$('#fileError'):$('#warning');
  dest.textContent='浏览器存储不可用，改动未保存。请检查网站存储权限。';return false
 }
 try{
  const m=read();
  transform(m);
  const entries=[...m.values()].map(p=>base.has(p.id)&&!p.purged?{...p,previous:base.get(p.id)}:p);
  localStorage.setItem(storageKey,JSON.stringify(entries));
  changes=m;warn('');return true;
 }catch(err){
  const reason=err.message==='conflict'?'该记录已在其他窗口更改。请关闭编辑框后重新打开。':'未能保存，请检查浏览器存储权限或空间。';
  const field=editor.open?$('#formError'):manage.open?$('#fileError'):null;
  if(field)field.textContent=reason;else warn(reason);
  return false;
 }
}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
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
function update(t,diff,message){
 const u={...t,...diff,stamp:Date.now()};
 if(!write(u,t)){render();return false}
 opened.delete(t.id);render();
 notice(message,()=>{
  if(write(t,getSnapshot(u))){render();notice('已撤销')}
 });
 return true;
}
function getSnapshot(t){return {...base.get(t.id),...patch(t)}}
function toggle(t){
 const done=t.lane==='done';
 update(t,{lane:done?t.level:'done',date:done?'':today()},done?'已移回待完成':'已标记完成');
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
 if(t.summary)body.append(el('p','lead',t.summary));
 if(t.detail)body.append(el('p','',t.detail));
 if(!t.summary&&!t.detail)body.append(el('p','','暂无详细记录，可点击编辑补充。'));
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
 if(t.module)ops.append(el('small','',t.module));
 body.append(ops);return body;
}
function record(t){
 const done=t.lane==='done',item=el('article','record '+t.lane),line=el('div','row');
 item.id='item-'+t.id;
 const tick=el('label','tick'),box=el('input');
 box.type='checkbox';box.checked=done;
 box.setAttribute('aria-label',(done?'标记未完成':'标记完成')+' · '+t.title);
 box.onchange=()=>toggle(t);tick.append(box);line.append(tick);
 if(!done){
  const level=btn(labels[t.level],()=>edit(t),'priority');
  level.title='修改优先级';level.setAttribute('aria-label',labels[t.level]+'优先级 · '+t.title);line.append(level);
 }
 const body=detailsFor(t);
 const head=btn('',()=>{
  if(opened.has(t.id))opened.delete(t.id);else opened.add(t.id);
  expand();
 },'moretitle');
 function expand(){
  const open=opened.has(t.id);
  item.classList.toggle('expanded',open);head.setAttribute('aria-expanded',String(open));body.hidden=!open;
 }
 head.setAttribute('aria-controls',body.id);
 head.append(el('span','title',t.title));
 const date=done?t.date:t.due;
 if(date){
  const time=el('time',!done&&date<today()?'late':'',(done?'':date===today()?'今天截止':date<today()?'逾期 · ':'截止 ')+(!done&&date===today()?'':date.replaceAll('-','.')));
  time.dateTime=date;head.append(time);
 }
 head.append(el('span','chevron'));expand();
 const pencil=btn('',()=>edit(t),'edit');pencil.title='编辑记录';pencil.setAttribute('aria-label','编辑 · '+t.title);
 pencil.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5l4 4M4 20l4.5-1 12-12a1.5 1.5 0 0 0 0-2l-1.5-1.5a1.5 1.5 0 0 0-2 0l-12 12z"/></svg>';
 line.append(head,pencil);item.append(line,body);return item;
}
function render(){
 const q=$('#search').value.trim().toLowerCase(),filter=$('#filter').value;
 const active=records().filter(t=>!t.deleted&&(!filter||filter===t.level)&&[t.title,t.summary,t.detail,t.module,...t.metrics.flat()].join(' ').toLowerCase().includes(q));
 for(const id of ['todo','done']){
  const section=$('#'+id),done=id==='done';
  const rows=active.filter(t=>(t.lane==='done')===done).sort((a,b)=>
   (done?b.date.localeCompare(a.date):levels.indexOf(a.level)-levels.indexOf(b.level))||b.stamp-a.stamp);
  section.querySelector('h2 span').textContent=rows.length;
  const list=section.querySelector('.items');
  list.replaceChildren(...rows.map(record));
  if(!rows.length)list.append(el('p','empty',q||filter?'没有匹配的记录':done?'暂无已完成记录':'没有待办了'));
 }
 if(manage.open)showTrash();
}
function resetFilter(){$('#filter').value='';$('#search').value=''}
function dateBox(){
 const done=f.completed.checked;
 $('#dateBox').hidden=!done;f.finished.disabled=!done;f.finished.required=done;
 if(done&&!f.finished.value)f.finished.value=today();
}
function edit(t){
 editing=t?.id||'';original=t;
 form.reset();$('#formError').textContent='';$('#extra').open=false;
 $('#formTitle').textContent=t?'编辑记录':'新建记录';$('#remove').hidden=!t;
 for(const k of ['title','summary','module','detail','due'])f.namedItem(k).value=t?.[k]||'';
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
 const t={id:editing||'user-'+crypto.randomUUID(),title,level:f.level.value,lane:done?'done':f.level.value,
  summary:f.summary.value.trim(),detail:f.detail.value.trim(),module:f.module.value.trim(),due:f.due.value,
  metrics,docs:[...document.querySelectorAll('#docOptions input:checked')].map(x=>x.value),date:done?f.finished.value:'',stamp:Date.now(),deleted:false};
 if(!write(t,original))return;
 const wasNew=!editing;
 editor.close();resetFilter();render();
 document.getElementById('item-'+t.id)?.scrollIntoView({block:'nearest'});
 notice(wasNew?'已新建并保存在此浏览器':'更改已保存');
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
 const data={type:'esotwin-personal',version:1,exported:new Date().toISOString(),records:records().map(validate),hidden:[...changes.values()].filter(t=>t.purged).map(t=>t.id)};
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
  if(payload.type!=='esotwin-personal'||payload.version!==1||!Array.isArray(payload.hidden))throw Error();
  const incoming=payload.records.map(validate);
  if(new Set(incoming.map(t=>t.id)).size!==incoming.length)throw Error();
  const matching=incoming.filter(t=>get(t.id).id).length;
  confirmAction('合并备份？','共 '+incoming.length+' 条记录，含回收站。将更新 '+matching+' 条同编号记录，保留当前浏览器独有的记录。','合并',()=>{
   if(save(m=>{
    for(const t of incoming)m.set(t.id,patch(t));
    for(const id of payload.hidden)if(base.has(id)&&!m.has(id))m.set(id,{id,deleted:true,purged:true});
   })){manage.close();resetFilter();render();notice('已导入备份')}
  },false)
 }catch{$('#fileError').textContent='请选择有效的 EsoTwin 备份文件（16 MB 以内）'}
};
window.addEventListener('storage',e=>{if(!e.key||e.key===storageKey){load();render()}});
function jump(){
 const id=location.hash.slice(1),node=document.getElementById(id);
 if(node?.matches('article.record')){opened.add(id.slice(5));render();document.getElementById(id).scrollIntoView({block:'start'})}
}
window.addEventListener('hashchange',jump);
load();render();jump();
