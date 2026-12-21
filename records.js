/* 잔향선 · real elapsed time and local battle comparisons. Never use AV or animation dt as a stopwatch. */
'use strict';
(()=>{
const KEY='afterline.records.1', RULES=1, LIMIT=30;
const styles={cross:'금빛 십자',ring:'수축 원',blink:'색 전환'};
const results={win:'승리',lose:'패배',limit:'제한 종료'};
const counts=['windows','manualParries','autoParries','parries','dodges','early','late','unanswered','taken','damage','breaks','ults','attempts'];
const copy=v=>JSON.parse(JSON.stringify(v));
const fmt=n=>Number(n).toLocaleString('ko-KR');
const styleOf=r=>r.config.parryStyle;
const speedOf=b=>b.speed===2?2:1;
const viewOf=m=>m===3?3:2;
const joinDate=t=>{const d=new Date(t),z=v=>String(v).padStart(2,'0');return z(d.getMonth()+1)+'.'+z(d.getDate())+' '+z(d.getHours())+':'+z(d.getMinutes())+':'+z(d.getSeconds())};
const validNum=n=>Number.isFinite(n)&&n>=0;
function valid(r){
 return !!r&&Number.isInteger(r.rules)&&validNum(r.at)&&r.at<8640000000000000&&validNum(r.ms)&&validNum(r.av)&&validNum(r.round)
  &&!!r.config&&Object.hasOwn(styles,r.config.parryStyle)&&Object.hasOwn(results,r.result)
  &&[2,3].includes(r.mode)&&[1,2].includes(r.speed)&&typeof r.auto==='boolean'&&validNum(r.config.assist)
  &&Array.isArray(r.changes)&&!!r.stats&&counts.every(k=>validNum(r.stats[k]));
}
function duration(ms){
 const tenths=Math.round(ms/100);
 return String(Math.floor(tenths/600)).padStart(2,'0')+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10
}
function delta(a,b){
 const v=Math.round(a.ms/100)-Math.round(b.ms/100);
 return v===0?'동일':(v<0?'−':'+')+(Math.abs(v)/10).toFixed(1)+'초'
}
const diffMap={count:'편성',flex:'편성',heroes:'아군 능력치',mobs:'적 편성',boss:'적 편성',first:'적 편성',parryMs:'판정 폭',tell:'전조 시간',assist:'자동 패링 확률',reward:'보상'};
function differences(a,b){
 const reasons=new Set();
 if(a.rules!==b.rules)reasons.add('규칙 버전');
 if(a.changes.length||b.changes.length)reasons.add('도중 변경');
 if(a.result!==b.result)reasons.add('승패');
 if(a.auto!==b.auto)reasons.add('자동 전투');
 if(a.speed!==b.speed)reasons.add('배속');
 if(a.mode!==b.mode)reasons.add('화면');
 for(const k of new Set([...Object.keys(a.config),...Object.keys(b.config)])){
  if(k==='parryStyle'||k==='seed'||(k==='flex'&&a.config.count===3&&b.config.count===3))continue;
  if(JSON.stringify(a.config[k])!==JSON.stringify(b.config[k]))reasons.add(Object.hasOwn(diffMap,k)?diffMap[k]:'전투 수치')
 }
 return [...reasons]
}
function median(xs){
 if(!xs.length)return null;
 const sorted=[...xs].sort((a,b)=>a-b),m=sorted.length>>1;
 return sorted.length%2?sorted[m]:(sorted[m-1]+sorted[m])/2
}
class Journal{
 constructor(now=()=>performance.now(),storage){
  this.now=now;this.entries=[];this.run=null;this.temporary=false;
  try{this.storage=storage===undefined?globalThis.localStorage:storage;this.read()}
  catch{this.temporary=true}
 }
 read(){
  if(this.temporary)return;
  try{
   const raw=this.storage.getItem(KEY);
   if(!raw)return;
   const list=JSON.parse(raw);
   if(Array.isArray(list))this.entries=list.filter(valid).slice(0,LIMIT)
  }catch{this.temporary=true}
 }
 // Restarting or discarding a run never commits a partial result.
 watch(b,mode){
  this.run={battle:b,started:false,since:null,ms:0,entry:null,changes:new Set()};
  this.sync(b,mode,b.auto||b.phase!=='choice')
 }
 // Every state transition is sampled once. Nested pauses never subtract time twice.
 sync(b,mode,command=false){
  const r=this.run;
  if(!r||b!==r.battle||r.entry)return;
  const now=this.now(),active=!b.paused&&!b.done;
  if(!r.started){
   if(!command||!active)return;
   Object.assign(r,{started:true,since:now,config:copy(b.cfg),auto:b.auto,speed:speedOf(b),mode:viewOf(mode),settings:b.settingsHistory.length});
   return
  }
  if(r.since!==null&&!active){r.ms+=Math.max(0,now-r.since);r.since=null}
  if(r.since===null&&active)r.since=now;
  if(r.auto!==b.auto)r.changes.add('자동 전투');
  if(r.speed!==speedOf(b))r.changes.add('배속');
  if(r.mode!==viewOf(mode))r.changes.add('화면');
  if(r.settings!==b.settingsHistory.length)r.changes.add('전투 수치')
 }
 elapsed(b){
  const r=this.run;
  if(!r||r.battle!==b)return 0;
  return Math.round(r.ms+(r.since===null?0:Math.max(0,this.now()-r.since)))
 }
 finish(b,mode){
  const r=this.run;
  if(!b.done||!r||r.battle!==b||!r.started)return null;
  if(r.entry)return r.entry;
  this.sync(b,mode);
  const entry={rules:RULES,at:Date.now(),ms:this.elapsed(b),result:b.done,round:b.round,av:+b.clock.toFixed(2),
   auto:r.auto,speed:r.speed,mode:r.mode,config:r.config,changes:[...r.changes],
   stats:Object.fromEntries(counts.map(k=>[k,b.counters[k]||0]))};
  r.entry=entry;
  this.read();
  this.entries.unshift(entry);this.entries.length=Math.min(LIMIT,this.entries.length);
  if(!this.temporary){
   try{this.storage.setItem(KEY,JSON.stringify(this.entries))}
   catch{this.temporary=true}
  }
  return entry
 }
 previous(current){
  const pos=this.entries.indexOf(current);
  return this.entries.slice(pos+1).find(r=>!differences(current,r).length)
 }
 csv(){
  const headers=['종료 일시(UTC)','판정 버전','결과','소요 시간','소요 시간(ms)','패링 연출','조작','자동 패링(%)','배속','화면','라운드','소비 AV','패링 기회','수동 패링','자동 패링','회피','빠름','늦음','미입력','받은 피해','가한 피해','그로기','궁극기','전투 중 변경','아군 수','일반 적 수','보스','전조(ms)','판정 폭(ms)'];
  const rows=this.entries.map(r=>{
   const c=r.stats,g=r.config;
   return [new Date(r.at).toISOString(),r.rules,results[r.result],duration(r.ms),r.ms,styles[styleOf(r)],r.auto?'자동':'수동',g.assist,r.speed,r.mode+'D',r.round,r.av,c.windows,c.manualParries,c.autoParries,c.dodges,c.early,c.late,c.unanswered,c.taken,c.damage,c.breaks,c.ults,changeText(r),Number(g.count),Number(g.mobs),g.boss?'있음':'없음',Number(g.tell),Number(g.parryMs)]
  });
  return '\ufeff'+[headers,...rows].map(row=>row.join(',')).join('\r\n')
 }
}
function changeText(r){
 if(!r.changes.length)return '';
 return ['자동 전투','배속','화면','전투 수치'].filter(k=>r.changes.includes(k)).join(' · ')||'설정 변경'
}
function condition(r){
 return (r.auto?'자동':'수동')+' · '+r.speed+'× · '+r.mode+'D · 보조 '+r.config.assist+'%'
}
function badge(r){return '<span class="signal-name '+styleOf(r)+'">'+styles[styleOf(r)]+'</span>'}
function resultLine(journal,r){
 if(!r)return '';
 const prev=journal.previous(r),label=r.changes.length?'조건 변경':prev?'직전 대비 '+delta(r,prev):'첫 기록';
 return '<div class="time-result">'+badge(r)+'<span><small>전투 시간</small><b>'+duration(r.ms)+'</b></span><span class="'+(!prev?'':r.ms<prev.ms?'faster':'')+'">'+label+'</span></div>'+
  (journal.temporary?'<small class="volatile">저장이 차단되어 이번 세션에서만 볼 수 있습니다.</small>':'')
}
function comparison(journal,base=0){
 const entries=journal.entries,ref=entries[base];
 const hint=journal.temporary?'저장이 차단되어 현재 세션에만 기록됩니다.':'이 브라우저에 최근 '+LIMIT+'판을 보관합니다.';
 if(!ref)return '<section class="record-empty"><strong>아직 완료한 전투가 없습니다</strong><p>한 판을 마치면 소요 시간과 패링 결과를 비교할 수 있습니다.</p><small>'+hint+'</small></section>';
 const options=entries.map((r,i)=>'<option value="'+i+'"'+(i===base?' selected':'')+'>'+styles[styleOf(r)]+' · '+results[r.result]+' · '+duration(r.ms)+'  ('+joinDate(r.at).slice(0,-3)+')'+'</option>').join('');
 const same=entries.filter(r=>!differences(r,ref).length);
 const cards=Object.keys(styles).map(key=>{
  const group=same.filter(r=>styleOf(r)===key),med=median(group.map(r=>r.ms));
  return '<div class="rec-card '+key+'"><span class="signal-name '+key+'">'+styles[key]+'</span><strong>'+(med===null?'—':duration(med))+'</strong><small>'+group.length+'판</small></div>'
 }).join('');
 const rows=entries.map((r,i)=>{
  const c=r.stats,g=r.config,diff=differences(r,ref);
  const mark=i===base?'기준':diff.length?'조건 다름':delta(r,ref);
  const localDiff=i!==base&&diff.length?'<p class="diff-note">다른 항목　'+diff.join(' · ')+'</p>':'';
  return '<details class="run-row'+(i===base?' is-base':'')+'"><summary>'+
   '<span class="run-date">'+joinDate(r.at)+'</span>'+badge(r)+
   '<span class="run-status">'+results[r.result]+(r.changes.length?' · 조건 변경':'')+'</span>'+
   '<strong>'+duration(r.ms)+'</strong><span class="run-delta'+(i!==base&&!diff.length&&r.ms<ref.ms?' faster':'')+'">'+mark+'</span></summary>'+
   '<div class="run-more"><p>'+condition(r)+' · '+r.round+'라운드 · '+r.av.toFixed(1)+' AV · 받은 피해 '+fmt(c.taken)+'</p>'+
   '<p>아군 '+Number(g.count)+'명 · 일반 적 '+Number(g.mobs)+'기'+(g.boss?' + 보스':'')+' · 전조 '+Number(g.tell)+'ms · 판정 폭 '+Number(g.parryMs)+'ms</p>'+
   '<p>기회 '+c.windows+'회　<strong>수동 패링 '+c.manualParries+' · 자동 패링 '+c.autoParries+' · 회피 '+c.dodges+'</strong></p>'+
   '<p>빠름 '+c.early+' · 늦음 '+c.late+' · 미입력 '+c.unanswered+'</p>'+
   (r.changes.length?'<p>전투 중 변경　'+changeText(r)+'</p>':'')+localDiff+
   (i===base?'':'<button type="button" class="subtle" data-base="'+i+'">이 전투를 기준으로</button>')+'</div></details>'
 }).join('');
 return '<section class="record-view"><div class="rec-top"><span>'+hint+'</span><div><button class="subtle" id="runsCSV">요약 CSV</button><button class="subtle" id="runsJSON">상세 JSON</button></div></div>'+
  '<div class="rec-select"><label for="compareBase">기준 전투</label><select id="compareBase">'+options+'</select></div>'+
  '<p class="ref-meta">'+condition(ref)+' · '+(ref.changes.length?'조건 변경으로 자동 비교 제외':'동일 조건 '+results[ref.result]+' 시간 중앙값')+'</p>'+
  '<div class="rec-grid">'+cards+'</div>'+
  '<div class="rec-caption"><strong>최근 전투 · '+entries.length+'판</strong><span>기록을 펼치면 패링 결과와 조건이 보입니다.</span></div>'+
  '<div class="run-list">'+rows+'</div><p class="rec-help">전투 시간은 첫 명령 또는 자동 진행부터 측정합니다. 일시정지·연습 시간은 제외하며, 같은 조건과 결과의 기록만 시간 차이를 표시합니다.</p></section>'
}
globalThis.AfterlineRecords={Journal,duration,delta,differences,median,resultLine,comparison};
})();
