// Local, per-battle event history. No network calls or screen recordings.
(()=>{
 'use strict';
 const key='wenshou.clearing.history.v1',seen=new WeakMap();
 let memory=[],temporary=false;
 function read(){
  if(temporary)return memory;
  try{
   const data=JSON.parse(localStorage.getItem(key)||'[]');
   return Array.isArray(data)?data.filter(m=>m&&typeof m.id==='string'&&Array.isArray(m.rows)&&m.rows.every(e=>e&&Number.isFinite(e.t))).slice(0,3):[];
  }catch{return memory;}
 }
 function save(game,interrupted=false){
  const ledger=game.battleLedger,rows=ledger?.actions;
  if(!rows||!['battle','reward','victory','defeat'].includes(game.phase))return;
  const prior=seen.get(ledger);
  if(prior?.finished)return;
  const ongoing=game.phase==='battle';
  if(ongoing&&(!interrupted||!rows.length))return;
  const record={
   id:prior?.id||crypto.randomUUID?.()||String(Date.now()),at:Date.now(),
   version:window.WENSHOU_RELEASE||'本地',wave:game.wave+1,mission:game.mission.name,
   heroes:ledger.heroes.map(h=>h.name).join(' / '),duration:game.waveTime,
   outcome:ongoing?'未结束':game.phase==='defeat'?'战败':'胜利',
   rows:rows.slice()
  };
  seen.set(ledger,{id:record.id,finished:!ongoing});
  memory=[record,...read().filter(m=>m.id!==record.id)].slice(0,3);
  try{localStorage.setItem(key,JSON.stringify(memory));}catch{temporary=true;}
 }
 const dialog=document.createElement('dialog');
 dialog.id='history-dialog';dialog.setAttribute('aria-labelledby','history-title');
 dialog.innerHTML=`
  <div class="history-head"><strong id="history-title">战斗记录</strong><span></span>
    <button type="button" data-copy>复制记录</button><button type="button" data-close>返回</button></div>
  <div class="history-tabs"></div>
  <section class="history-view">
   <div class="history-bar"><button type="button" data-play>逐条播放</button><input type="range" aria-label="操作序号" min="0" step="1"><output></output></div>
   <div class="history-state" role="status"></div><ol></ol>
  </section>
  <div class="history-empty" hidden>战斗结束后，这里会显示最近三场的操作和伤害。</div>
  <textarea hidden aria-label="可复制的战斗记录" readonly></textarea>`;
 document.body.append(dialog);
 const get=s=>dialog.querySelector(s),tabs=get('.history-tabs'),list=get('ol'),bar=get('input'),play=get('[data-play]'),copy=get('[data-copy]'),fallback=get('textarea');
 let matches=[],current=null,index=0,clock=null;
 const n=v=>Number((Number(v)||0).toFixed(2));
 function stamp(t){return t.toFixed(1)+'s';}
 function info(e){
  const subject=[e.actor,e.card].filter(Boolean).join(' · ');
  const outcome=[e.detail,e.cost?'−'+n(e.cost)+' 费':'',e.damage?'−'+n(e.damage)+' 血':'',e.shield?'吸收 '+n(e.shield):''].filter(Boolean).join(' · ');
  return [stamp(e.t),e.kind,[subject,e.target].filter(Boolean).join(' → '),outcome];
 }
 function state(e){
  return ['灵能 '+n(e.energy),'预留 '+n(e.reserved),e.point?'落点 '+e.point:''].filter(Boolean).join('  ·  ');
 }
 function stop(){
  clearTimeout(clock);clock=null;play.textContent='逐条播放';
 }
 function seek(i){
  if(!current?.rows.length)return;
  list.children[index]?.classList.remove('current');
  index=i;bar.value=i;
  const el=list.children[i];el.classList.add('current');
  list.scrollTop=el.offsetTop-(list.clientHeight-el.offsetHeight)/2;
  get('output').textContent=(i+1)+' / '+current.rows.length;
  get('.history-state').textContent=state(current.rows[i]);
 }
 function select(i){
  stop();current=matches[i];index=0;fallback.hidden=true;fallback.value='';
  copy.textContent='复制记录';copy.disabled=!current;
  const empty=!current?.rows.length;
  get('.history-empty').hidden=!empty;get('.history-view').hidden=empty;
  get('.history-head span').textContent=temporary?'存储不可用 · 仅本页':current?current.heroes+' · '+n(current.duration)+' 秒':'仅保存在此浏览器';
  Array.from(tabs.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  list.replaceChildren();
  if(empty)return;
  bar.max=current.rows.length-1;
  for(const e of current.rows){
   const li=document.createElement('li');
   li.dataset.tone=['拒绝','打断','取消','未命中','受击'].includes(e.kind)?'warn':e.kind==='命中'?'hit':'action';
   for(const text of info(e)){const cell=document.createElement('span');cell.textContent=text;li.append(cell);}
   list.append(li);
  }
  seek(current.rows.length-1);
 }
 function open(){
  matches=read();tabs.replaceChildren();
  matches.forEach((m,i)=>{
   const b=document.createElement('button');b.type='button';
   const date=new Date(m.at);
   b.textContent=(i?'前 '+i+' 场':'最近')+' · '+m.mission+' · '+m.outcome;
   b.title=date.toLocaleString();b.onclick=()=>select(i);tabs.append(b);
  });
  if(!dialog.open)dialog.showModal();
  select(0);
 }
 play.onclick=()=>{
  if(clock){stop();return;}
  if(index===current.rows.length-1)seek(0);
  const next=()=>{if(index===current.rows.length-1){stop();return;}
   clock=setTimeout(()=>{seek(index+1);next();},850);};
  play.textContent='暂停';next();
 };
 bar.oninput=()=>{stop();seek(Number(bar.value));};
 list.onclick=e=>{const li=e.target.closest('li');if(li){stop();seek(Array.prototype.indexOf.call(list.children,li));}};
 get('[data-close]').onclick=()=>dialog.close();
 dialog.onclose=stop;
 copy.onclick=async()=>{
  stop();const m=current;
  const text=[new Date(m.at).toLocaleString(),m.version,m.mission,m.outcome,m.heroes].join(' · ')+'\n'+
   m.rows.map(e=>[...info(e),state(e),e.id,e.targetId].filter(Boolean).join('  ')).join('\n');
  try{
   await navigator.clipboard.writeText(text);
   if(current===m)copy.textContent='已复制';
  }catch{
   if(current!==m)return;
   fallback.value=text;fallback.hidden=false;fallback.focus();fallback.select();copy.textContent='长按复制';
  }
 };
 window.BattleHistory={save,open};
})();
