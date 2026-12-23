/* 잔향선 — deterministic event-driven combat. No rendering or browser dependency. */
'use strict';
(() => {
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x)), round=Math.round;
const units={
 yun:{name:'윤슬',role:'평타 딜러',type:'deal',hp:1480,atk:355,def:78,spd:132,color:'#8bc9ff',basic:'물결탄',skill:'만조',ult:'창해일섬',hint:'단일 피해 후 다음 일반 공격 2회 강화',ultimate:'적 전체에 큰 피해 · 평타 강화 2회',parry:'반격 · 에너지 충전 · 강인도 추가 감소'},
 si:{name:'시온',role:'행동 조작',type:'support',hp:1380,atk:210,def:84,spd:123,color:'#b6afff',basic:'먹비',skill:'시간 접기',ult:'우중정원',hint:'다른 아군 1명의 행동 당김 · 피해 증가 2턴',ultimate:'자신을 제외한 아군 전체 행동 당김 · 에너지 +15',parry:'팀 에너지 충전 · 자신에게 회피 1회'},
 tae:{name:'태강',role:'실드 탱커',type:'tank',hp:2180,atk:208,def:172,spd:99,color:'#ffbb70',basic:'충각',skill:'방어 전개',ult:'불침 성벽',hint:'아군 전체 보호막 · 적의 공격 유도 2턴',ultimate:'전체 공격 · 강화 보호막 · 반격 태세 2턴',parry:'팀 보호막 · 자신의 방어 강화 2턴'},
 lee:{name:'이현',role:'디버퍼',type:'support',hp:1400,atk:245,def:90,spd:125,color:'#ca9cff',basic:'암호탄',skill:'약점 노출',ult:'망각 지대',hint:'적 1명 방어 감소와 지속 피해 2턴 · 행동 지연',ultimate:'전체 공격 · 방어 감소 · 지속 피해 · 행동 지연',parry:'팀 에너지 충전 · 자신에게 회피 1회'},
 da:{name:'다온',role:'힐러',type:'support',hp:1540,atk:220,def:100,spd:115,color:'#64e6bc',basic:'진정탄',skill:'응급 처치',ult:'소생 신호',hint:'아군 1명의 HP 회복 · 에너지 +10',ultimate:'생존 아군 전체 회복 · 보호막',parry:'팀 에너지 충전 · 자신에게 회피 1회'},
 ryu:{name:'류진',role:'보조 딜러',type:'deal',hp:1450,atk:275,def:76,spd:112,color:'#ff8774',basic:'점사',skill:'협공 지령',ult:'적색 궤도',hint:'적 하나를 표식 · 아군 일반 공격 시 추가 사격',ultimate:'전체 공격 · 모든 적 표식 2턴',parry:'반격 · 에너지 충전 · 강인도 추가 감소'},
 blade:{name:'파수체',hp:1220,atk:300,def:75,spd:110,guard:80,color:'#ffa379'},
 eye:{name:'포격체',hp:1010,atk:288,def:62,spd:104,guard:65,color:'#f3b866'},
 boss:{name:'균열 집행자',hp:4350,atk:388,def:112,spd:93,guard:165,color:'#ff9561'}
};
const initial={
 count:3,flex:'lee',mobs:2,boss:true,first:'blade',sp:3,energy:60,parryStyle:'cross',
 mobHp:100,mobAtk:100,mobSpd:100,bossHp:100,bossAtk:100,bossSpd:100,guard:100,
 basic:100,skill:100,ult:100,shields:100,heal:100,boost:75,advance:45,delay:22,
 breakPush:25,energyRate:100,shieldDef:30,parryMs:340,tell:1500,reward:100,defense:'none',assist:50,rewards:true,
 firstCycle:150,cycle:100,limit:20,maxEnergy:100,overdrive:50,
 // 약점 규칙(가정): 켜면 약점 속성 공격·패링만 강인도를 깎는다.
 weakRule:false,parryBreak:30,elements:{yun:'water',si:'wind',tae:'earth',lee:'dark',da:'light',ryu:'fire'},weakness:{blade:['water'],eye:['fire'],boss:['water']},
 heroes:Object.fromEntries(Object.entries(units).filter(([,s])=>s.role).map(([k,u])=>[k,{hp:u.hp,atk:u.atk,def:u.def,spd:u.spd}]))
};
const defaults=()=>JSON.parse(JSON.stringify(initial));
const defenses=['none','chance','always'];
// Fill in keys missing from older saved settings. Returns a new object.
function normalize(cfg){
 const copy=JSON.parse(JSON.stringify(cfg));
 delete copy.seed;
 if(!['cross','ring','blink'].includes(copy.parryStyle))copy.parryStyle='cross';
 if(!defenses.includes(copy.defense))copy.defense=!(copy.assist>0)?'none':copy.assist>=100?'always':'chance';
 if(!Number.isFinite(copy.assist))copy.assist=initial.assist;
 if(typeof copy.rewards!=='boolean')copy.rewards=true;
 if(typeof copy.weakRule!=='boolean')copy.weakRule=false;
 if(!Number.isFinite(copy.parryBreak))copy.parryBreak=initial.parryBreak;
 if(!copy.elements)copy.elements=JSON.parse(JSON.stringify(initial.elements));
 if(!copy.weakness)copy.weakness=JSON.parse(JSON.stringify(initial.weakness));
 return copy
}
const autoChance=cfg=>{const c=normalize(cfg);return c.defense==='none'?0:c.defense==='always'?100:clamp(c.assist,0,100)};
const statusNames={boost:'만조',buff:'피해 증가',shield:'보호막',fort:'방어 강화',evade:'회피',taunt:'도발',riposte:'반격',weak:'방어 감소',dot:'침식',mark:'표식',break:'그로기'};
function windowFor(c,level=0){
 const scale=[1,.8,.63][level],total=round(c.tell*(level===2?.87:1));
 const span=Math.min(total*.8,round(c.parryMs*scale)),mid=total*.74;
 return {total,span,mid,from:Math.max(50,mid-span*.5),to:Math.min(mid+span*.5,total-30)}
}
const inWindow=(q,time)=>time>=q.from&&time<=q.to;
const presets={
 standard:{mobs:2,boss:true,first:'blade',mobHp:100,mobAtk:100,mobSpd:100,bossHp:100,bossAtk:100,bossSpd:100,guard:100,overdrive:50},
 raid:{mobs:0,boss:true,first:'blade',mobHp:100,mobAtk:100,mobSpd:100,bossHp:290,bossAtk:175,bossSpd:135,guard:130,overdrive:50},
 hard:{mobs:4,boss:true,first:'blade',mobHp:150,mobAtk:180,mobSpd:115,bossHp:180,bossAtk:190,bossSpd:120,guard:125,overdrive:55}
};
const roles=['yun','si','tae','lee','da','ryu'];
const alive=x=>x&&x.hp>0;
const ratio=x=>x.hp/x.max;
const fmt=x=>Math.max(0,Math.ceil(x-1e-7));
const round2=x=>Math.round(x*100)/100;
// Whole 1e-7 steps: float noise cannot break ties, and the order stays transitive.
const avKey=x=>Math.round(x*1e7);
const turnOrder=(a,avA,b,avB)=>avKey(avA)-avKey(avB)||(+b.ally)-(+a.ally)||a.slot-b.slot;
class Battle{
 constructor(cfg,events=()=>{},opts={}){
  this.cfg=normalize(cfg);this.emit=events;this.seed=(opts.seed??Math.random()*4294967296)>>>0;this.rng=this.seed;this.bench=opts.bench||null;
  this.settingsHistory=[{av:0,config:this.cfg}];this.clock=0;this.round=1;this.next=cfg.firstCycle;this.sp=cfg.sp;this.queue=[];this.seq=0;this.serial=0;this.log=[];
  this.counters={windows:0,attempts:0,parries:0,manualParries:0,autoParries:0,dodges:0,early:0,late:0,unanswered:0,chanceFails:0,skipped:0,offsetTotal:0,offsetCount:0,allyTurns:0,foeTurns:0,extraTurns:0,kills:0,damage:0,taken:0,breaks:0,ults:0};
  this.spent={choice:0,action:0,parry:0};
  this.auto=false;this.touched=false;/* 자동 전투 중 직접 입력 */this.speed=1;this.paused=false;this.phase='init';this.time=0;this.version=0;this.done=null;this.selected=null;this.partner=null;this.current=null;this.owner=null;
  this.party=roles.slice(0,3);if(cfg.count===4)this.party.push(cfg.flex);
  this.heroes=this.party.map((k,i)=>this.unit(k,i,true));
  let list=Array.from({length:cfg.mobs},(_,j)=>cfg.first==='mix'?(j%2?'blade':'eye'):cfg.first==='blade'?(j%2?'eye':'blade'):cfg.first==='close'?'blade':'eye');
  if(cfg.boss||!list.length)list.splice(Math.floor(list.length/2),0,'boss');
  this.foes=list.map((k,i)=>this.unit(k,i,false));let counts={};
  for(const a of this.foes)if(this.foes.filter(x=>x.key===a.key).length>1){counts[a.key]=(counts[a.key]||0)+1;a.name+=' '+String.fromCharCode(64+counts[a.key])}
  this.all=[...this.heroes,...this.foes];this.selected=this.foes[0];this.note('system','교전 개시 · 아군 '+cfg.count+'명 / 적 '+list.length+'기');
  this.nextTurn()
 }
 unit(key,i,ally){
  let d={...units[key],...this.cfg.heroes[key]};let c=this.cfg,p=key==='boss'?'boss':'mob';
  if(!ally){d.hp=round(d.hp*c[p+'Hp']/100);d.atk=round(d.atk*c[p+'Atk']/100);d.spd=round(d.spd*c[p+'Spd']/100);d.guard=round(d.guard*c.guard/100)}
  return {...d,key,id:(ally?'a':'e')+i,slot:i,ally,max:d.hp,maxGuard:d.guard||0,energy:ally?Math.min(c.energy,c.maxEnergy):0,shield:0,dist:10000,turns:0,buffs:{},damage:0,taken:0,blocked:0,healing:0,counter:0,ultra:0,phase2:false,queued:false}
 }
 canApply(cfg){
  return !this.done&&cfg.limit>=this.round&&(cfg.parryStyle??'cross')===this.cfg.parryStyle&&!['count','flex','mobs','boss','first','firstCycle','sp','energy'].some(k=>cfg[k]!==this.cfg[k])
 }
 apply(cfg){
  if(!this.canApply(cfg))return false;
  this.cfg=normalize(cfg);
  for(const a of this.all){
   const fresh=this.unit(a.key,a.slot,a.ally),hp=ratio(a);
   a.hp=a.hp>0?Math.max(1,round(hp*fresh.max)):0;
   a.max=fresh.max;a.atk=fresh.atk;a.def=fresh.def;a.spd=round(fresh.spd*(a.phase2?1.18:1));
   if(!a.ally){
    a.guard=a.guard>0?Math.max(1,round(a.guard/a.maxGuard*fresh.maxGuard)):0;
    a.maxGuard=fresh.maxGuard
   }
   a.shield=Math.min(a.max,a.shield);a.energy=Math.min(a.energy,cfg.maxEnergy)
  }
  this.settingsHistory.push({av:round2(this.clock),config:this.cfg});
  this.note('system','수치 변경 · HP 및 강인도 비율과 남은 거리 유지');return true
 }
 // mulberry32. Neighbouring seeds must not share their first rolls.
 random(){
  this.rng=(this.rng+0x6D2B79F5)>>>0;let t=this.rng;
  t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);
  return ((t^t>>>14)>>>0)/4294967296
 }
 isWeak(h,t){return !!(h&&t&&(this.cfg.weakness[t.key]||[]).includes(this.cfg.elements[h.key]))}
 // 강인도 감소와 그로기 진입을 한곳에서 처리한다.
 breakGuard(t,br){
  if(!alive(t)||t.ally||t.buffs.break||br<=0)return;
  t.guard=Math.max(0,t.guard-round(br));if(!t.guard){
   this.put(t,'break',1);this.move(t,-this.cfg.breakPush);this.counters.breaks++;
   this.note('break',t.name+' 그로기 · 받는 피해 +40%');this.event('break',{a:t});
  }
 }
 find(id){return this.all.find(x=>x.id===id)}
 living(allies){return (allies?this.heroes:this.foes).filter(alive)}
 av(u){return u.dist/Math.max(1,u.spd)}
 compare(a,b){return turnOrder(a,this.av(a),b,this.av(b))}
 note(kind,msg){let row={round:this.round,av:round2(this.clock),kind,msg};this.log.push(row);this.version++;this.emit({type:'log',row})}
 event(type,p={}){this.version++;this.emit({type,...p})}
 setPhase(name,ms=0){this.phase=name;this.time=0;this.duration=ms;this.version++}
 put(a,k,n){if(!alive(a))return;a.buffs[k]={n,born:this.serial};this.version++}
 shield(a,value,n=2){if(!alive(a))return;a.shield=Math.min(a.max,Math.max(a.shield,round(value*this.cfg.shields/100)));this.put(a,'shield',n);this.event('float',{a,label:'방벽 '+a.shield,tone:'shield'})}
 give(a,v){if(alive(a)&&a.ally&&!a.queued){a.energy=clamp(a.energy+round(v*this.cfg.energyRate/100),0,this.cfg.maxEnergy);this.version++}}
 move(a,pct){if(!alive(a))return;a.dist=Math.max(0,a.dist-10000*pct/100);this.event('float',{a,label:(pct>0?'당김 ':'지연 ')+Math.abs(round(pct))+'%',tone:'buff'})}
 heal(a,pct){if(!alive(a))return;const v=Math.min(a.max-a.hp,round(a.max*pct*this.cfg.heal/100));a.hp+=v;this.current.actor.healing+=v;this.event('float',{a,label:'+'+v,tone:'heal'});this.note('heal',a.name+' 회복 +'+v)}
 target(){if(!alive(this.selected))this.selected=this.living(false)[0];return this.selected}
 choose(a){if(this.paused||this.done||!alive(a))return;const before=[this.selected,this.partner];if(!a.ally)this.selected=a;else if(this.canAssist(a))this.partner=a;if(this.auto&&(before[0]!==this.selected||before[1]!==this.partner))this.touched=true;this.version++}
 canAssist(a){let owner=this.owner;return this.phase==='choice'&&a.ally&&alive(a)&&owner&&(owner.key==='da'||owner.key==='si'&&a!==owner)}
 supportFor(h){
  const pals=this.living(true);
  if(h.key==='da')return pals.sort((a,b)=>ratio(a)-ratio(b))[0];
  if(h.key==='si')return pals.filter(x=>x!==h).sort((a,b)=>(b.atk*(0.55+this.av(b)/100))-(a.atk*(0.55+this.av(a)/100)))[0];
  return h
 }
 end(reason){if(this.done)return true;this.done=reason;this.owner=null;this.current=null;this.queue=[];this.setPhase('end');this.note('system',reason==='win'?'적 전원 격파':reason==='limit'?'라운드 제한 초과':reason==='bench'?'턴 고정 측정 종료':'팀 전투 불능');this.event('end',{reason});return true}
 check(){if(!this.living(false).length)return this.end('win');if(!this.living(true).length)return this.end('lose');return false}
 nextTurn(){
  if(this.check())return;
  if(this.bench&&this.counters.allyTurns+this.counters.foeTurns>=this.bench.turns)return this.end('bench');
  this.owner=null;this.current=null;this.partner=null;this.extra=false;
  let candidates=this.all.filter(alive).sort((a,b)=>this.compare(a,b)),u=candidates[0],dt=Math.min(this.av(u),Math.max(0,this.next-this.clock));
  for(const a of candidates)a.dist=Math.max(0,a.dist-dt*a.spd);
  this.clock+=dt;
  if(this.clock>=this.next-1e-7&&this.av(u)>1e-7){if(!this.bench&&this.round>=this.cfg.limit)return this.end('limit');this.round++;this.next+=this.cfg.cycle;this.note('system','라운드 '+this.round+' 시작');return this.nextTurn()}
  this.serial++;u.turns++;this.counters[u.ally?'allyTurns':'foeTurns']++;this.owner=u;u.dist=0;
  if(u.buffs.dot){let h=this.heroes.find(x=>x.key==='lee');this.note('dot',u.name+' · 침식');this.hit(h,u,0.53,0,'dot');if(this.check())return;if(!alive(u)){this.setPhase('between',240);return}}
  if(u.buffs.break){delete u.buffs.break;u.guard=u.maxGuard;this.note('system',u.name+' 그로기 회복')}
  this.beginChoice()
 }
 beginChoice(){
  let u=this.owner;if(!alive(u)){this.owner=null;return this.setPhase('between',120)}
  this.partner=this.supportFor(u);this.target();
  if(u.ally){this.setPhase('choice',520);if(!this.extra)this.note('turn',u.name+' · 행동 선택');this.event('turn',{u,extra:this.extra})}
  else this.beginFoe(u)
 }
 finishTurn(){
  const a=this.owner;
  if(alive(a)){
   for(const [k,b] of Object.entries(a.buffs)){
    if(b.born===this.serial||['break','boost','evade'].includes(k))continue;
    if(--b.n<=0){delete a.buffs[k];if(k==='shield')a.shield=0}
   }
  }
  this.owner=null;this.partner=null;this.extra=false;this.current=null;this.setPhase('between',180)
 }
 push(actor,kind,target,cause=''){
  let rank=kind==='follow'||kind==='counter'?0:1;
  this.queue.push({actor,kind,target,cause,rank,num:++this.seq});this.queue.sort((a,b)=>a.rank-b.rank||a.num-b.num);this.version++
 }
 ultimate(u){
  if(!u||!alive(u)||this.paused||this.done||u.queued||u.energy<this.cfg.maxEnergy)return false;
  u.queued=true;u.energy=0;this.push(u,'ult',this.target());this.note('ult',u.name+' · 궁극기 예약');
  if(this.phase==='choice'){this.resumeChoice=true;this.drain()}
  else if(this.phase==='between')this.drain();
  return true
 }
 canUse(kind){return this.phase==='choice'&&!this.paused&&!this.done&&alive(this.owner)&&this.owner.ally&&(kind==='basic'||kind==='skill'&&this.sp>0&&(this.owner.key!=='si'||this.living(true).length>1))}
 act(kind){
  if(!this.canUse(kind))return false;
  let u=this.owner,foe=this.target();if(!foe)return false;
  let t=kind==='skill'&&['si','da'].includes(u.key)?this.partner:foe;
  if(!alive(t))t=this.supportFor(u);
  if(!this.extra)u.dist=10000;
  this.sp=clamp(this.sp+(kind==='skill'?-1:1),0,5);
  this.resumeChoice=false;this.cast({actor:u,kind,target:t,extra:this.extra});return true
 }
 cast(a){
  if(a.kind==='ult'){a.actor.queued=false;a.actor.ultra++;this.counters.ults++}
  if(!alive(a.target)&&!a.target?.ally)a.target=this.target();
  let h=a.actor;a.title=a.kind==='counter'?(a.cause==='parry'?'패링 반격':'반격'):a.kind==='follow'?'지원 사격':h[a.kind];
  if(a.kind==='basic'&&h.buffs.boost)a.title='해일 연격';
  if(a.kind==='skill'&&h.key==='tae')a.target=h;
  this.current=a;this.setPhase('cast',a.kind==='ult'?1130:a.kind==='basic'?490:a.kind==='skill'?710:440);
  this.note(a.kind,(a.extra?'추가 턴 · ':'')+h.name+'  '+a.title+(a.target&&a.target!==h?' → '+a.target.name:''));this.event('cast',{a})
 }
 nextFoeMove(u){
  if(u.key==='boss'){
   if(u.turns%3===0)return {title:'광역 미사일',area:true,power:1.05,kind:'missile'};
   return {title:u.phase2?'붕괴창 · 폭주':'균열의 창',power:u.phase2?2.1:1.78,kind:'heavy'}
  }
  if(u.key==='eye')return u.turns%3===0?{title:'낙하 충격',kind:'heavy',power:1.68}:{title:'광선 포격',kind:'laser',power:1};
  return u.turns%2?{title:'교차 참격',kind:'heavy',power:1.58}:{title:'속검',kind:'swift',power:0.94}
 }
 beginFoe(h,preferred=null){
  h.dist=10000;
  let a=this.living(true),provoke=a.find(x=>x.buffs.taunt);
  let victim=(a.includes(preferred)?preferred:null)||provoke||a[(Math.max(0,h.turns-1)+h.slot)%a.length];let move=this.nextFoeMove(h);
  this.current={actor:h,target:victim,...move};
  this.note('foe',h.name+' · '+move.title+' → '+(move.area?'아군 전체':victim.name));
  if(move.kind==='heavy'){
   this.counters.windows++;const win=windowFor(this.cfg,h.key==='boss'?(h.phase2?2:1):0),total=win.total;
   this.qte={...win,guard:victim,attempt:null,succeed:null,auto:false,struck:false,verdict:null};
   this.setPhase('qte',total);this.event('warn',{a:this.current})
  }else{this.setPhase('danger',830);this.event('warn',{a:this.current})}
 }
 // Only the target may defend. This never consumes or resets a normal turn.
 parry(byAuto=false,method='block',pick=null){
  if(this.paused||this.phase!=='qte'||this.qte.attempt!==null)return false;
  const q=this.qte,dodge=method==='dodge';
  if((!dodge&&method!=='block')||!alive(q.guard)||(pick&&pick!==q.guard))return false;
  q.method=method;q.auto=byAuto;if(!byAuto&&this.auto)this.touched=true;
  q.attempt=this.time;q.succeed=inWindow(q,this.time);q.offset=round(q.attempt-q.mid);
  this.counters.attempts++;this.version++;
  if(!byAuto){this.counters.offsetCount++;this.counters.offsetTotal+=Math.abs(q.offset)}
  if(!q.succeed)return false;
  q.contact=dodge?107:124;
  this.setPhase('clash',dodge?500:680);
  return true
 }
 strike(){
  const q=this.qte;
  if(!q?.succeed||q.struck||this.time<q.contact)return;
  q.struck=true;
  const dodge=q.method==='dodge',stamp=(q.offset>0?'+':'')+q.offset+'ms';
  if(dodge)this.counters.dodges++;
  else{this.counters.parries++;this.counters[q.auto?'autoParries':'manualParries']++}
  this.note(dodge?'dodge':'parry',(q.auto?'자동 ':'')+(dodge?'회피':'패링')+' 성공 · '+q.guard.name+' · 피해 0 · '+stamp);
  this.event(dodge?'evaded':'perfect',{a:q.guard,victim:q.guard,source:this.current.actor,method:q.method});
  this.event('float',{a:q.guard,label:dodge?'회피 · 0':'패링 · 0',tone:dodge?'heal':'shield'})
 }
 missedDefense(q){
  if(q.attempt===null){
   this.counters[q.verdict||'unanswered']++;
   this.note('miss',q.verdict==='chanceFails'?'확률 패링 실패':q.verdict==='skipped'?'패링 안 함':'방어 미입력');return
  }
  const early=q.attempt<q.from,stamp=(q.offset>0?'+':'')+q.offset+'ms';
  this.counters[early?'early':'late']++;
  this.note('miss',(q.method==='dodge'?'회피':'패링')+' 실패 · '+(early?'빠름 ':'늦음 ')+stamp);
  this.event('early',{a:this.current})
 }
 reward(h,enemy){
  if(!this.cfg.rewards)return;
  if(this.cfg.weakRule&&this.isWeak(h,enemy)){this.counters.weakParries=(this.counters.weakParries||0)+1;this.breakGuard(enemy,this.cfg.parryBreak)}
  let m=this.cfg.reward/100;
  if(h.type==='deal'){this.give(h,24*m);this.push(h,'counter',enemy,'parry');this.note('parry','반격 예약 · 에너지 회복')}
  if(h.type==='support'){for(const a of this.living(true))this.give(a,17*m);this.put(h,'evade',1);this.note('parry','팀 에너지 회복 · 확정 회피 1회')}
  if(h.type==='tank'){for(const a of this.living(true))this.shield(a,185*m);this.put(h,'fort',2);this.note('parry','팀 보호막 · 방어 강화 2턴')}
 }
 hit(h,t,k,br=0,tag=''){
  if(!alive(t)||!h)return;
  // Fixed-turn runs measure pacing only: attacks keep their events but change no HP or ally state.
  if(this.bench&&!h.ally){this.event('hit',{h,a:t,dmg:0,block:0,tag});this.note('taken',t.name+'  −0');return}
  if(!h.ally&&t.buffs.evade){delete t.buffs.evade;this.event('float',{a:t,label:'회피',tone:'heal'});this.note('heal',t.name+' · 회피 1회 사용');return}
  let def=t.def*(t.buffs.weak?.55:1),v=Math.max(1,round(h.atk*k*250/(250+def)*(h.buffs.buff?1.33:1)*(t.buffs.break?1.4:1)*(h.phase2?1.16:1)*(t.buffs.fort?1-this.cfg.shieldDef/100:1)));
  if(this.bench)v=0;
  let block=Math.min(t.shield,v);t.shield-=block;v-=block;t.blocked+=block;if(t.shield<=0)delete t.buffs.shield;
  const dmg=Math.min(t.hp,v);t.hp-=dmg;h.damage+=dmg;t.taken+=dmg;
  if(h.ally)this.counters.damage+=dmg;else this.counters.taken+=dmg;
  this.event('hit',{h,a:t,dmg,block,tag});
  this.note(h.ally?'damage':'taken',t.name+'  −'+dmg+(block?'  (보호막 '+block+' 흡수)':''));
  if(!alive(t)){t.shield=0;t.buffs={};if(!t.ally)this.counters.kills++;this.note('fall',t.name+' 전투 불능');this.event('fall',{a:t});if(this.selected===t)this.target();return}
  if(!t.ally){
   if(this.cfg.weakRule&&!this.isWeak(h,t))br=0;
   this.breakGuard(t,br);
   if(t.key==='boss'&&!t.phase2&&ratio(t)<=this.cfg.overdrive/100){
    t.phase2=true;t.spd=round(t.spd*1.18);this.note('boss','집행자 폭주 · 속도 +18%, 공격 +16%');this.event('rage',{a:t})
   }
  }else{
   this.give(t,12);
   if(t.buffs.riposte&&alive(h))this.push(t,'counter',h,'tank')
  }
 }
 resolveFoe(){
  let a=this.current,h=a.actor,t=a.target;
  const q=this.qte;
  if(this.phase==='clash'&&q?.succeed){
   this.strike();
   if(q.method!=='dodge')this.reward(q.guard,h);
   a.deflected=true;
  }else{
   this.event('impact',{a});
   if(this.phase==='qte')this.missedDefense(q);
   for(const u of a.area?this.living(true):[t])this.hit(h,u,a.power,0,a.kind)
  }
  this.setPhase('resolve',q?.succeed?165:360);this.qte=null
 }
 resolveHero(){
  let a=this.current,h=a.actor,t=a.target,c=this.cfg,foes=this.living(false),team=this.living(true);
  let basic=c.basic/100,skill=c.skill/100,ult=c.ult/100;
  const hit=(x,m,b)=>this.hit(h,x,m,b,a.kind);
  this.event('impact',{a});
  if(a.kind==='follow'||a.kind==='counter'){
   h.counter++;hit(t,a.kind==='follow'?.87:a.cause==='parry'?1.12*c.reward/100:1.08,a.kind==='follow'?12:32);this.give(h,7)
  }else if(a.kind==='basic'){
   const enhanced=!!h.buffs.boost;let m=h.key==='yun'?1.32:1;
   if(enhanced){m*=1+c.boost/100;if(--h.buffs.boost.n<=0)delete h.buffs.boost}
   hit(t,basic*m,enhanced?38:20);this.give(h,23);
   const sniper=team.find(x=>x.key==='ryu'&&x!==h);
   if(sniper&&alive(t)&&t.buffs.mark)this.push(sniper,'follow',t);
   if(h.key==='yun'&&!alive(t)&&!a.extra&&this.living(false).length)this.push(h,'extra',null,'kill')
  }else if(a.kind==='skill'){
   this.give(h,32);
   if(h.key==='yun'){this.put(h,'boost',2);hit(t,1.39*skill,26)}
   if(h.key==='si'){this.move(t,c.advance);this.put(t,'buff',2);this.event('buff',{a:t})}
   if(h.key==='tae'){for(const u of team)this.shield(u,h.def*1.8+125);this.put(h,'taunt',2);this.put(h,'fort',2)}
   if(h.key==='lee'){this.put(t,'weak',2);this.put(t,'dot',2);this.move(t,-c.delay);hit(t,1.18*skill,26)}
   if(h.key==='da'){this.heal(t,.36);this.give(t,10)}
   if(h.key==='ryu'){this.put(t,'mark',2);hit(t,1.45*skill,25)}
  }else if(a.kind==='ult'){
   if(h.key==='yun'){for(const x of foes)hit(x,(x===t?3.55:2.12)*ult,42);this.put(h,'boost',2)}
   if(h.key==='si'){for(const u of team)if(u!==h){this.move(u,Math.min(100,c.advance+22));this.give(u,15);this.put(u,'buff',2)}}
   if(h.key==='tae'){for(const x of foes)hit(x,1.52*ult,32);for(const u of team)this.shield(u,h.def*2.6+170,3);this.put(h,'riposte',2);this.put(h,'taunt',2)}
   if(h.key==='lee'){for(const x of foes){this.put(x,'weak',3);this.put(x,'dot',3);this.move(x,-c.delay);hit(x,1.58*ult,30)}}
   if(h.key==='da'){for(const u of team){this.heal(u,.49);this.shield(u,h.atk*.85)}}
   if(h.key==='ryu'){for(const x of foes){this.put(x,'mark',2);hit(x,2.1*ult,34)}}
  }
  this.setPhase('resolve',a.kind==='ult'?500:325)
 }
 drain(){
  if(this.check())return;
  while(this.queue.length){
   let a=this.queue.shift();if(!alive(a.actor))continue;
   if(a.kind==='extra'){
    if(this.owner!==a.actor)continue;
    this.extra=true;this.counters.extraTurns++;this.current=null;this.note('extra',a.actor.name+' · 처치로 추가 턴');return this.beginChoice()
   }
   if(!alive(a.target)&&a.kind==='follow')continue;
   return this.cast(a)
  }
  if(this.resumeChoice&&alive(this.owner)){
   this.resumeChoice=false;this.current=null;this.target();if(!alive(this.partner))this.partner=this.supportFor(this.owner);this.setPhase('choice',520);this.event('turn',{u:this.owner,extra:this.extra});return
  }
  this.resumeChoice=false;this.finishTurn()
 }
 think(){
  if(this.done||this.paused)return;
  for(const h of this.living(true)){
   let allies=this.living(true);
   if(h.key==='da'&&allies.every(x=>ratio(x)>.7))continue;
   if(h.key==='si'&&this.owner===h&&allies.length<2)continue;
   if(this.ultimate(h))return
  }
  if(this.phase!=='choice')return;
  let h=this.owner;
  this.selected=this.living(false).sort((a,b)=>a.hp-b.hp)[0];this.partner=this.supportFor(h);
  const good={yun:!h.buffs.boost&&this.selected.hp>h.atk,si:!!this.partner,tae:this.living(true).some(a=>a.shield<a.max*.1),da:this.living(true).some(a=>ratio(a)<.72),ryu:!this.target()?.buffs.mark,lee:!this.target()?.buffs.weak};
  this.act(good[h.key]&&this.canUse('skill')?'skill':'basic')
 }
 tick(ms){
  if(this.paused||this.done)return;
  const before=this.time,timed=this.phase==='qte'||this.phase==='clash';
  this.spent[this.phase==='choice'?'choice':timed?'parry':'action']+=ms;
  if(this.phase==='choice'&&!this.auto)return;
  this.time+=ms*(timed?1:this.speed);
  if(this.phase==='qte'){
   const q=this.qte;
   if(q.attempt===null&&!q.signaled&&inWindow(q,this.time)){q.signaled=true;this.event('flash',{a:this.current})}
   // Cross the midpoint only once. A prior manual attempt always wins.
   if(q.attempt===null&&this.auto&&before<q.mid&&this.time>=q.mid){
    const mode=this.cfg.defense;
    if(mode==='none')q.verdict='skipped';
    else if(mode==='chance'&&this.random()*100>=this.cfg.assist)q.verdict='chanceFails';
    else{const carry=this.time-q.mid;this.time=q.mid;this.parry(true);this.time=carry}
   }
  }
  if(this.phase==='clash'&&this.time>=this.qte.contact)this.strike();
  if(this.time<this.duration)return;
  switch(this.phase){
   case 'choice':this.think();break;
   case 'cast':this.resolveHero();break;
   case 'clash':case 'danger':case 'qte':this.resolveFoe();break;
   case 'resolve':this.drain();break;
   case 'between':if(this.auto&&this.living(true).some(x=>x.energy>=this.cfg.maxEnergy&&(x.key!=='da'||this.living(true).some(y=>ratio(y)<=.7))))this.think();
    if(this.phase==='between')this.nextTurn();break
  }
 }
 timeline(n=7){
  let list=[];
  const extra=(u,label)=>{if(alive(u))list.push({u,label,t:0})};
  if(this.current)extra(this.current.actor,this.current.kind==='ult'?'궁':this.current.kind==='counter'?'반':this.current.kind==='follow'?'추':'현재');
  for(let a of this.queue)extra(a.actor,({ult:'궁',counter:'반',extra:'추가',follow:'추'})[a.kind]);
  if(this.owner&&(this.phase==='choice'||this.resumeChoice))extra(this.owner,this.extra?'추가':this.resumeChoice?'대기':'현재');
  const turns=this.all.filter(alive).map(u=>({u,t:this.av(u)+((u===this.owner&&this.av(u)<1e-6&&(this.phase==='choice'||this.resumeChoice))?10000/u.spd:0)}));
  while(list.length<n&&turns.length){turns.sort((a,b)=>turnOrder(a.u,a.t,b.u,b.t));let a=turns[0];list.push({u:a.u,label:String(fmt(a.t)),t:a.t});a.t+=10000/a.u.spd}
  return list.slice(0,n)
 }
}
globalThis.Flow={units,roles,defaults,normalize,autoChance,Battle,alive,ratio,fmt,clamp,statusNames,windowFor,inWindow,presets};
})();
