/* 잔향선 · 화면 없이 자동 전투를 반복해 세 패링 방식을 비교한다. 기록(Journal)에는 남기지 않는다. */
'use strict';
(()=>{
const STEP=16, SLICE=12, MAX_TICKS=1000000;
const KEYS=['none','chance','always'];
const int=(v,min,max,d)=>Number.isFinite(+v)?Math.min(max,Math.max(min,Math.round(+v))):d;
// 시드와 판 번호를 섞어 uint32를 만든다.
function mix(seed,i){
 let x=(seed+Math.imul(i+1,0x9e3779b9))>>>0;
 x=Math.imul(x^(x>>>16),0x85ebca6b);
 x=Math.imul(x^(x>>>13),0xc2b2ae35);
 return (x^(x>>>16))>>>0
}
function quantile(xs,p){
 if(!xs.length)return null;
 const s=[...xs].sort((a,b)=>a-b),at=(s.length-1)*p,lo=Math.floor(at),hi=Math.ceil(at);
 return s[lo]+(s[hi]-s[lo])*(at-lo)
}
const median=xs=>quantile(xs,.5);
const abortError=()=>Object.assign(new Error('반복 측정이 취소되었습니다.'),{name:'AbortError'});
const pause=()=>new Promise(done=>setTimeout(done,0));
function sample(b){
 const c=b.counters,s=b.spent,ms=s.choice+s.action+s.parry,turns=c.allyTurns+c.foeTurns+c.extraTurns;
 return {outcome:b.done,ms,allyTurns:c.allyTurns,foeTurns:c.foeTurns,av:b.clock,
  secPerTurn:turns?ms/1000/turns:null,parryShare:ms?s.parry/ms:null,windows:c.windows,parries:c.parries}
}
function summarize(key,label,samples,mode){
 const outcomes={win:0,lose:0,limit:0,bench:0};
 let windows=0,parries=0;
 for(const s of samples){outcomes[s.outcome]++;windows+=s.windows;parries+=s.parries}
 const used=mode==='bench'?samples:samples.filter(s=>s.outcome==='win');
 const of=k=>median(used.map(s=>s[k]).filter(v=>v!==null));
 const times=used.map(s=>s.ms);
 return {key,label,n:samples.length,outcomes,
  ms:times.length?{median:median(times),p10:quantile(times,.1),p90:quantile(times,.9)}:null,
  allyTurns:of('allyTurns'),foeTurns:of('foeTurns'),av:of('av'),secPerTurn:of('secPerTurn'),parryShare:of('parryShare'),
  successRate:windows?parries/windows:null}
}
async function run(cfg,{mode='complete',runs=100,turns=30,speed=1,seed=1,onProgress,signal}={}){
 const Flow=globalThis.Flow;
 mode=mode==='bench'?'bench':'complete';
 runs=int(runs,1,1000,100);turns=int(turns,1,200,30);speed=+speed===2?2:1;seed=Number(seed)>>>0;
 const base=Flow.normalize(cfg),assist=base.assist;
 const labels={none:'패링 안 함',chance:'확률 패링 '+assist+'%',always:'항상 패링'};
 // 세 방식 모두 같은 판수, 같은 순서의 시드로 진행한다.
 const total=runs*KEYS.length,cases=[];
 let done=0,since=Date.now();
 const check=()=>{if(signal?.aborted)throw abortError()};
 const breathe=async()=>{
  if(Date.now()-since<SLICE)return;
  await pause();check();since=Date.now()
 };
 check();
 // 호출한 쪽이 먼저 화면을 그릴 수 있게 한 번 양보한다.
 await pause();check();
 for(const key of KEYS){
  const samples=[];
  for(let i=0;i<runs;i++){
   const opts={seed:mix(seed,i)};
   if(mode==='bench')opts.bench={turns};
   const b=new Flow.Battle({...base,defense:key},()=>{},opts);
   b.auto=true;b.speed=speed;
   for(let ticks=0;!b.done;ticks++){
    if(ticks>=MAX_TICKS)throw new Error('전투가 끝나지 않아 반복 측정을 중단했습니다. ('+labels[key]+', '+(i+1)+'번째 판, 시드 '+opts.seed+')');
    b.tick(STEP);
    if(ticks%256===255)await breathe()
   }
   samples.push(sample(b));
   onProgress?.(++done,total);check();
   await breathe()
  }
  cases.push(summarize(key,labels[key],samples,mode))
 }
 return {mode,runs,turns,speed,seed,assist,cases}
}
const num=(v,d=0)=>v===null?'—':Number(v).toLocaleString('ko-KR',{maximumFractionDigits:d});
const pct=v=>v===null?'—':num(v*100,1)+'%';
const sec=v=>v===null?'—':(v/1000).toFixed(1)+'초';
const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
function view(result){
 const bench=result.mode==='bench';
 const rows=[
  ['판수',c=>num(c.n)],
  [bench?'결과 (턴 고정)':'결과 (승 / 패 / 제한)',c=>bench?'턴 고정 '+c.outcomes.bench:c.outcomes.win+' / '+c.outcomes.lose+' / '+c.outcomes.limit],
  ['완료 시간 중앙값',c=>sec(c.ms?c.ms.median:null)],
  ['완료 시간 p10~p90',c=>c.ms?sec(c.ms.p10)+' ~ '+sec(c.ms.p90):'—'],
  ['아군 / 적 턴',c=>num(c.allyTurns,1)+' / '+num(c.foeTurns,1)],
  ['AV',c=>num(c.av,1)],
  ['턴당 시간',c=>c.secPerTurn===null?'—':c.secPerTurn.toFixed(2)+'초'],
  ['패링 시간 비중',c=>pct(c.parryShare)],
  ['기회당 성공률',c=>pct(c.successRate)]
 ];
 return '<table class="batch-compare"><thead><tr><th scope="col">항목</th>'+
  result.cases.map(c=>'<th scope="col">'+esc(c.label)+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(([name,cell])=>'<tr><th scope="row">'+name+'</th>'+result.cases.map(c=>'<td>'+cell(c)+'</td>').join('')+'</tr>').join('')+
  '</tbody></table><p>화면 없이 계산한 값이며 실제 화면과 조금 다를 수 있음. '+
  (bench?'HP를 고정하고 같은 턴 수만 진행 ('+result.turns+'턴). 시간은 고정한 턴을 모두 마친 값입니다.':'완료 시간은 승리한 판 기준입니다.')+'</p>'
}
function csv(result){
 const headers=['모드','배속','시드','고정 턴','확률(%)','사례','판수','승리','패배','제한','턴 고정','완료 시간 중앙값(ms)','p10(ms)','p90(ms)','아군 턴','적 턴','AV','턴당 시간(초)','패링 시간 비중','기회당 성공률'];
 const rows=result.cases.map(c=>[
  result.mode,result.speed,result.seed,result.mode==='bench'?result.turns:null,result.assist,c.label,c.n,
  c.outcomes.win,c.outcomes.lose,c.outcomes.limit,c.outcomes.bench,c.ms?.median,c.ms?.p10,c.ms?.p90,
  c.allyTurns,c.foeTurns,c.av,c.secPerTurn,c.parryShare,c.successRate
 ]);
 const cell=v=>{const s=String(v??'');return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s};
 return '\ufeff'+[headers,...rows].map(r=>r.map(cell).join(',')).join('\r\n')
}
globalThis.AfterlineBatch={run,view,csv};
})();
