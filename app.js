'use strict';
const labels={now:'高',next:'中',later:'低'};
const docs=new Map(DATA.docs.map(d=>[d.id,d]));
const local=location.protocol==='file:';
const el=(tag,cls,text)=>{
 const e=document.createElement(tag);
 if(cls)e.className=cls;
 if(text!=null)e.textContent=text;
 return e;
};
function record(t){
 const done=t.lane==='done', item=el('details','record '+t.lane), line=el('summary');
 item.id='item-'+t.id;
 const priority=done?el('span','check','✓'):el('span','priority',labels[t.lane]);
 priority.setAttribute('aria-label',done?'已完成':labels[t.lane]+'优先级');
 line.append(priority,el('span','title',t.title));
 if(done)line.append(el('time','date',t.date.replaceAll('-','.')));
 const expand=el('span','chevron');
 expand.setAttribute('aria-hidden','true');
 line.append(expand);
 const body=el('div','content');
 body.append(el('p','lead',t.summary),el('p','',t.detail));
 if(t.metrics.length){
  const metrics=el('dl');
  for(const [label,value] of t.metrics){
   const row=el('div');
   row.append(el('dt','',label),el('dd','',value));
   metrics.append(row);
  }
  body.append(metrics);
 }
 const sources=el('div','sources');
 sources.append(el('span','',done?'实验依据':'相关资料'));
 for(const key of t.docs){
  const d=docs.get(key);
  if(!d)continue;
  if(local&&d.path){
   const link=el('a','',d.title);
   link.href="../../../"+d.path.split('/').map(encodeURIComponent).join('/');
   link.target='_blank';link.rel='noopener';sources.append(link);
  }else{
   const note=el('details','note');
   note.append(el('summary','',d.title),el('p','',d.note));
   sources.append(note);
  }
 }
 body.append(sources);
 item.append(line,body);
 return item;
}
const updated=document.querySelector('#updated');
updated.dateTime=DATA.date;
updated.textContent='更新于 '+DATA.date.replaceAll('-','.');
for(const id of ['todo','done']){
 const section=document.getElementById(id);
 const entries=DATA.tasks.filter(t=>(t.lane==='done')===(id==='done'));
 section.querySelector('h2 span').textContent=entries.length;
 section.append(...entries.map(record));
 if(!entries.length)section.append(el('p','empty','暂无记录'));
}
function jump(){
 const target=document.getElementById(location.hash.slice(1));
 if(target?.matches('details.record')){
  target.open=true;
  target.scrollIntoView({block:'start'});
 }
}
window.addEventListener('hashchange',jump);
jump();
