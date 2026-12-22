'use strict';
(() => {
const {Battle,units,roles,defaults,ratio,fmt,alive,clamp,statusNames}=Flow;
const $=s=>document.getElementById(s), many=(q,where=document)=>[...where.querySelectorAll(q)],icon=k=>'<svg class="icon" aria-hidden="true"><use href="#i-'+k+'"></use></svg>';
const clone=x=>JSON.parse(JSON.stringify(x)),nfmt=x=>Math.round(x).toLocaleString('ko-KR'),press=(el,v)=>el.setAttribute('aria-pressed',String(!!v));
const touch=()=>matchMedia('(max-width:1050px),(max-height:610px)').matches;

const fields={
 hp:['최대 HP',500,5000,50,''],atk:['공격력',60,900,1,''],def:['방어력',0,500,1,''],spd:['속도',50,240,1,''],
 mobHp:['HP',25,400,5,'%'],mobAtk:['공격력',10,300,5,'%'],mobSpd:['일반 적 속도',25,200,5,'%'],
 bossHp:['HP',25,500,5,'%'],bossAtk:['공격력',10,300,5,'%'],bossSpd:['보스 속도',25,200,5,'%'],overdrive:['폭주 진입 HP',10,90,5,'%'],guard:['적 강인도',25,300,5,'%'],
 basic:['일반 공격 피해',25,300,5,'%'],skill:['스킬 피해',25,300,5,'%'],ult:['궁극기 피해',25,300,5,'%'],shields:['보호막량',0,250,5,'%'],heal:['치유량',0,250,5,'%'],boost:['윤슬 강화 평타 보너스',0,200,5,'%'],advance:['시온 행동 당김',0,100,1,'%'],delay:['이현 행동 지연',0,100,1,'%'],breakPush:['그로기 행동 지연',0,100,1,'%'],
 sp:['시작 스킬 포인트',0,5,1,''],energy:['시작 에너지',0,200,5,''],maxEnergy:['궁극기 필요 에너지',50,200,5,''],energyRate:['에너지 회복량',25,250,5,'%'],
 firstCycle:['첫 라운드 길이',80,300,5,'AV'],cycle:['이후 라운드 길이',50,250,5,'AV'],limit:['최대 라운드',1,50,1,''],
 parryMs:['성공 판정 폭',80,800,10,'ms'],tell:['공격 전조 시간',750,3000,50,'ms'],reward:['반격·실드·에너지 보상 배율',25,250,5,'%'],assist:['자동 패링 확률',0,100,5,'%'],shieldDef:['탱커 방어 강화 시 피해 감소',0,70,5,'%']
};
const parryStyles={
 cross:{name:'금빛 십자',hint:'적 앞에 금빛 십자가 나타날 때 누르세요.'},
 ring:{name:'수축 원',hint:'작아지는 원이 기준 띠에 겹칠 때 누르세요.'},
 blink:{name:'색 전환',hint:'주황색 게이지가 청백색으로 바뀌고 패링 버튼이 빛날 때 누르세요.'}
};
const defenses={none:'패링 안 함',chance:'확률',always:'항상'};
const assistValue=value=>clamp(Math.round(value/fields.assist[3])*fields.assist[3],0,100);
let state=defaults(),draft,tab='team',editing='yun',b,scene,rendered=-1,sound=false,audio,toastJob,modalPause=false,drawerPause=false,pausedByHide=false;
const safeRead=k=>{try{return localStorage.getItem('afterline.3.'+k)}catch{}};
function save(k,s){try{localStorage.setItem('afterline.3.'+k,s)}catch{}}
sound=safeRead('fx')!=='off';
// Saved settings from any version become a complete, in-range config. Broken input falls back to the defaults.
function restore(saved){
 const out=defaults();
 try{
  if(!saved||saved.version!==3)return out;
  const cfg=Flow.normalize(saved.cfg);
  for(const [k,a] of Object.entries(fields)){
   if(['hp','atk','def','spd'].includes(k)){for(let key of roles)if(Number.isFinite(cfg.heroes?.[key]?.[k]))out.heroes[key][k]=clamp(cfg.heroes[key][k],a[1],a[2])}
   else if(Number.isFinite(cfg[k]))out[k]=clamp(cfg[k],a[1],a[2])
  }
  // Before the defense option existed, 0% meant "off". Keep a usable chance for when it is chosen later.
  if(!Object.hasOwn(defenses,saved.cfg.defense)&&out.assist<=0)out.assist=defaults().assist;
  out.assist=assistValue(out.assist);
  out.defense=cfg.defense;out.rewards=cfg.rewards;
  out.parryStyle=cfg.parryStyle;
  out.count=cfg.count===4?4:3;out.flex=roles.slice(3).includes(cfg.flex)?cfg.flex:'lee';out.boss=!!cfg.boss;
  out.first=['blade','mix','close','ranged'].includes(cfg.first)?cfg.first:'blade';out.mobs=clamp(Math.round(+cfg.mobs||0),out.boss?0:1,4);
  return out
 }catch{return defaults()}
}
function readSettings(){
 try{state=restore(JSON.parse(safeRead('config')||'null'))}catch{state=defaults()}
}
globalThis.AfterlineApp={restore,missReason};
readSettings();draft=clone(state);
function toast(s){clearTimeout(toastJob);$('toast').textContent=s;$('toast').hidden=false;toastJob=setTimeout(()=>$('toast').hidden=true,1550)}
// Procedural sound: a short cue, a layered metallic strike and a separate evasive whoosh.
function unlockFX(){
 if(!sound)return;
 try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}
}
function reflectAudio(dodge=false){
 if(!sound)return;
 unlockFX();if(!audio)return;
 try{
  const t=audio.currentTime, rate=audio.sampleRate,span=dodge?.26:.115;
  const data=audio.createBuffer(1,Math.ceil(rate*span),rate),v=data.getChannelData(0);
  for(let i=0;i<v.length;i++)v[i]=(Math.random()*2-1)*Math.pow(1-i/v.length,dodge?1.2:3);
  const n=audio.createBufferSource(),filter=audio.createBiquadFilter(),g=audio.createGain();
  n.buffer=data;filter.type=dodge?'bandpass':'highpass';
  filter.frequency.setValueAtTime(dodge?4400:1750,t);filter.frequency.exponentialRampToValueAtTime(dodge?480:700,t+span);
  g.gain.value=dodge?.18:.115;
  n.connect(filter).connect(g).connect(audio.destination);n.start(t);
  if(dodge){tone(780,200,.23,.027,'triangle');return}
  tone(176,49,.19,.106,'triangle');
  const metallic=[[827,.078,.48],[1337,.059,.39],[1987,.038,.23],[2763,.040,.33],[3457,.019,.43],[5293,.017,.15]];
  for(const [f,a,d] of metallic){
   const partial=audio.createOscillator(),amp=audio.createGain();partial.type='sine';
   partial.frequency.setValueAtTime(f*1.027,t);partial.frequency.exponentialRampToValueAtTime(f,t+.022);
   amp.gain.setValueAtTime(.0001,t);amp.gain.linearRampToValueAtTime(a,t+.002);amp.gain.exponentialRampToValueAtTime(.0001,t+d);
   partial.connect(amp).connect(audio.destination);partial.start(t);partial.stop(t+d+.02)
  }
 }catch{}
}
function audioButton(){
 $('sound').innerHTML=icon(sound?'audio':'muted');$('sound').title=sound?'효과음 끄기':'효과음 켜기';
 $('sound').setAttribute('aria-label',$('sound').title);press($('sound'),sound);
}
function tone(start,end,d=.18,vol=.04,shape='sine',delay=0){
 if(!sound)return;
 try{
  audio??=new AudioContext();if(audio.state==='suspended')audio.resume();let t=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();
  o.type=shape;o.frequency.setValueAtTime(start,t);o.frequency.exponentialRampToValueAtTime(end,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g).connect(audio.destination);o.start(t);o.stop(t+d+.02)
 }catch{}
}
function spark(){tone(880,1190,.32,.047);tone(1320,1600,.34,.035,'sine',.07)}
function mountIcons(){for(let e of many('[data-icon]'))e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon))}
function portrait(key){return '<img draggable="false" alt="" src="'+scene.faces[key]+'">'}
function thumb(key){return '<span class="thumb" style="--tone:'+units[key].color+'">'+portrait(key)+'</span>'}
const modelIcon=k=>({yun:'skill',si:'clock',tae:'shield',lee:'star',da:'cure',ryu:'attack'})[k]||'attack';
function showPop(a,text,tone){
 let p=scene.points[a.id];if(!p||!text)return;
 if(p.off&&a.ally){
   const tile=$('member-'+a.id)?.getBoundingClientRect(),fr=scene.field.getBoundingClientRect();
   if(!tile||fr.width<1)return;p={x:tile.x+tile.width*.5-fr.x,y:tile.y-fr.y,h:13}
 }else if(p.off)return;
 const div=document.createElement('span'),count=many('[data-pop="'+a.id+'"]',$('pops')).length;
 div.dataset.pop=a.id;div.className='pop '+tone;div.textContent=text;
 div.style.left=clamp(p.x/scene.w*100+(count%2?2:0),9,92)+'%';div.style.top=clamp((p.y-p.h*.68)/scene.h*100-(count%3)*5.6,17,74)+'%';
 $('pops').append(div);setTimeout(()=>div.remove(),980)
}
const journal=new AfterlineRecords.Journal();
let ready=false;
function track(command=false){
 if(ready&&!practice)journal.sync(b,scene.mode,command)
}
function onEvent(e){
 if(!scene)return;
 scene.signal(e);
 if(e.type==='float')showPop(e.a,e.label,e.tone);
 if(e.type==='hit'){showPop(e.a,e.dmg?nfmt(e.dmg):'방어',e.h.ally?'':'enemy');if(e.block&&e.dmg)showPop(e.a,'방벽 −'+e.block,'shield');tone(132,44,.2,.038,'triangle')}
 if(e.type==='break')showPop(e.a,'그로기','weak');
 if(e.type==='rage')showPop(e.a,'폭주','enemy');
 if(e.type==='flash'){tone(757,1470,.112,.055,'sine');tone(2037,2120,.124,.019,'triangle',.022)}
 if(e.type==='perfect')reflectAudio(false);
 if(e.type==='evaded')reflectAudio(true);
 if(e.type==='impact'&&b.qte)showPop(e.a.target,missReason(b.qte),'enemy');
 if(e.type==='early')tone(173,69,.15,.028,'triangle');
 if(e.type==='warn'){tone(162,110,.165,.036,'triangle');if(e.a.kind!=='heavy')tone(295,147,.26,.044,'triangle',.13)}
 if(e.type==='cast')tone(e.a.kind==='ult'?206:500,e.a.kind==='ult'?980:247,e.a.kind==='ult'?.65:.22,.042,'triangle');
 if(e.type==='end'){if(!practice)journal.finish(b,scene.mode);if(e.reason==='win'){spark();tone(770,1400,.52,.06,'triangle',.24)}else tone(190,53,.6,.05)}
}
function start(opts={}){
 const auto=opts.auto??(b?.auto||false),speed=opts.speed??(b?.speed||1);
 b=new Battle(state,onEvent);b.auto=auto;b.speed=speed;rendered=-1;
 if(ready)journal.watch(b,scene.mode);
 $('pops').replaceChildren();$('end').hidden=true;scene.reset();buildField();paintUI();updateControls();updateDirty()
}
const defenseText=c=>c.defense==='chance'?'패링 '+c.assist+'%':c.defense==='always'?'패링 항상':'패링 안 함';
function updateControls(){
 press($('auto'),b.auto);
 $('auto').innerHTML=icon('auto')+'자동'+(b.auto&&!practice?'<em>'+defenseText(b.cfg)+'</em>':'');
 $('auto').title='자동 전투 (A) · '+defenseText(b.cfg);press($('speed'),b.speed===2);
 $('speed').innerHTML=icon('fast')+b.speed+'×';
 $('pause').innerHTML=icon(b.paused?'play':'pause');$('pause').title=b.paused?'계속 (P)':'일시 정지 (P)';$('pause').setAttribute('aria-label',$('pause').title);
 $('pauseOverlay').hidden=!b.paused||!!b.done||$('modal').open||document.body.classList.contains('show-panel')
}
function pause(on=!b.paused){if(!b.done){b.paused=on;track(b.auto||b.phase!=='choice');b.version++;updateControls()}}
function setView(n){
 if(n===3&&scene.mode===3&&scene.models)scene.models.turn=0;
 if(!scene.setMode(n)){toast('3D 화면은 WebGL이 지원되는 브라우저에서 열어 주세요.');return}
 for(let el of many('[data-mode]'))press(el,+el.dataset.mode===n);
 $('field').dataset.mode=String(n);track();save('mode',String(n));rendered=-1;scene.draw(0)
}
function control(c){
 if(practice&&c!=='pause')return;
 if(c==='auto'){b.auto=!b.auto;track(b.auto);if(b.phase==='choice')b.time=0;toast(b.auto?'자동 전투 · '+defenseText(b.cfg)+' · 직접 입력 우선':'수동 전투');b.version++;updateControls()}
 if(c==='speed'){b.speed=b.speed===2?1:2;track();updateControls();toast(b.speed+'배속 · 패링 판정 시간 유지')}
 if(c==='pause')pause();
 if(c==='basic'||c==='skill'){
  if(b.act(c)){if(b.auto){b.auto=false;updateControls()}track(true)}else if(c==='skill'&&b.phase==='choice')toast(!b.sp?'스킬 포인트가 부족합니다.':'지원할 아군이 없습니다.')
 }
 if(c==='retry'){start();toast('현재 설정으로 다시 시작했습니다.')}
}
function requestUlt(a){
 if(practice)return;
 if(!alive(a))return;
 if(b.ultimate(a)){if(b.auto)b.touched=true;track(true)}else{if(a.queued)toast(a.name+'의 궁극기가 이미 대기 중입니다.');else if(!b.paused)toast(a.ult+' · 에너지 '+a.energy+'/'+b.cfg.maxEnergy)}
}
function buffHTML(u){
 return Object.entries(u.buffs).map(([k,v])=>'<i class="'+(u.ally?'':'bad')+'">'+statusNames[k]+(k==='break'||k==='evade'?'':k==='shield'?' '+u.shield:' '+v.n)+'</i>').join('')
}
function buildField(){
 $('targets').innerHTML=b.all.map(u=>'<button class="target" id="target-'+u.id+'" data-id="'+u.id+'"><span class="label"></span><span class="reticle"></span><span class="status"></span></button>').join('');
 $('party').innerHTML=b.heroes.map((h,i)=>'<div class="member" id="member-'+h.id+'" style="--tone:'+h.color+'"><div class="status"></div><div class="herohead"><button class="avatar" data-hero="'+h.id+'" aria-label="'+h.name+' 정보">'+portrait(h.key)+'</button><button class="ultimate" data-ult="'+h.id+'">'+icon(modelIcon(h.key))+'<b></b><kbd>'+(i+1)+'</kbd></button></div><div class="name"><span>'+h.name+'</span><span class="unit-hp"></span></div><span class="hp"><i></i><strong></strong></span></div>').join('')
}
function place(){
 const {points:p,w,h,narrow}=scene;if(!b||!w)return;
 let crowded=b.foes.length>=4;
 for(const u of b.all){
  const q=p[u.id],btn=$('target-'+u.id);if(!q||!btn)continue;btn.style.display=q.off?'none':'';if(q.off)continue;
  let wide=clamp(q.h*(u.ally?.51:.75),w*(crowded?.088:.098),w*(crowded?.10:.156));
  let height=q.h;
  btn.style.left=(q.x-wide/2)/w*100+'%';btn.style.width=wide/w*100+'%';btn.style.height=height/h*100+'%';btn.style.top=(q.y-height)/h*100+'%';btn.style.zIndex=String(1+Math.round(q.y/h*100));
  let info=btn.querySelector('.label');info.style.width=(u.key==='boss'?(crowded?9.5:11.8):narrow&&crowded?13:crowded?7.4:8.6)+'cqw';
  info.style.bottom='calc(100% + '+(!u.ally&&narrow&&crowded&&u.slot%2===0?9:2)+'px)';
  if(!u.ally&&narrow)info.style.minWidth=crowded?'12cqw':'14cqw'
 }
}
function drawLabels(){
 for(const u of b.all){
  let el=$('target-'+u.id);
  el.hidden=!alive(u)||u.ally&&!b.canAssist(u);
  if(el.hidden)continue;
  const chosen=u.ally?u===b.partner:u===b.selected;
  el.className='target '+(chosen?'lock ':'')+(u.ally?'allyMark ':'')+(u.key==='boss'?'boss ':'')+(u.buffs.break?'tired':'');
  el.setAttribute('aria-label',u.name+' HP '+u.hp+'/'+u.max+(u.ally?' 지원 지정':' 강인도 '+u.guard+' / '+u.maxGuard+' 공격 지정'));press(el,chosen);
  el.classList.toggle('attacking',b.current?.actor===u);el.title=u.name+' · HP '+u.hp+' / '+u.max+(u.ally?'':' · 강인도 '+u.guard+'/'+u.maxGuard+' · 속도 '+u.spd);
  el.querySelector('.label').innerHTML='<span class="enemyname">'+(u.phase2?'폭주 ':'' )+u.name+'</span>'+(u.ally?'':'<span class="bars"><span class="hp"><i style="width:'+ratio(u)*100+'%"></i></span><span class="guard"><i style="width:'+u.guard/u.maxGuard*100+'%"></i></span></span>');
  el.querySelector('.status').innerHTML=u.ally?'':buffHTML(u)
 }
 place();
 for(const u of b.heroes){
  const el=$('member-'+u.id),ult=el.querySelector('.ultimate'),can=b.canAssist(u),ready=alive(u)&&u.energy>=b.cfg.maxEnergy&&!u.queued;
  el.classList.toggle('current',u===b.owner||u===b.current?.actor||can&&u===b.partner);el.classList.toggle('targeted',can&&u===b.partner);el.dataset.down=String(!alive(u));
  el.querySelector('.status').innerHTML=buffHTML(u);
  const avatar=el.querySelector('.avatar');
  avatar.disabled=!!practice||b.phase==='qte'||b.phase==='clash';
  avatar.title=u.name+(avatar.disabled?(b.current?.target===u?' · 공격 대상':''):can?' 지원 대상으로 선택':' 기술과 패링 보상');
  avatar.setAttribute('aria-label',avatar.title);
  el.querySelector('.unit-hp').textContent=alive(u)?nfmt(u.hp):'전투 불능';
  el.querySelector('.hp i').style.width=ratio(u)*100+'%';el.querySelector('.hp strong').style.width=100*u.shield/u.max+'%';
  ult.classList.toggle('ready',ready);ult.classList.toggle('queued',u.queued);ult.style.setProperty('--power',100*u.energy/b.cfg.maxEnergy+'%');ult.disabled=!alive(u)||b.paused||!!b.done||!!practice;
  ult.querySelector('b').textContent=u.queued?'예약':ready?'궁극기':'궁 '+Math.floor(100*u.energy/b.cfg.maxEnergy)+'%';
  ult.title=u.name+' · '+u.ult+' ('+u.energy+'/'+b.cfg.maxEnergy+') · '+u.ultimate;
  ult.setAttribute('aria-label',ult.title)
 }
 $('timeline').innerHTML=b.timeline(scene.h<375?6:7).map(({u,label},i)=>'<span class="tick" style="--tone:'+(u.ally?u.color:'#ff9f85')+'" title="'+u.name+' · '+label+(i?' AV':'')+'">'+portrait(u.key)+'<em>'+label+'</em></span>').join('')
}
function lineItem(r){return '<div class="row" data-kind="'+r.kind+'"><span class="timecode">'+r.av.toFixed(1)+' AV</span><span class="msg">'+r.msg+'</span></div>'}
function dock(){
 const a=b.current?.actor||b.owner||b.target();if(!a){$('now').innerHTML='<h2>교전 종료</h2><p>누적 피해 '+nfmt(b.counters.damage)+' · 라운드 '+b.round+'</p>';$('feed').innerHTML=b.log.slice(-5).reverse().map(lineItem).join('');return}
 const t=b.target(),isMove=b.phase==='choice',active=b.current;
 const defense=b.phase==='qte'?parryStyles[b.cfg.parryStyle].name+' · 패링 또는 회피':b.phase==='clash'&&b.qte.struck?(b.qte.method==='dodge'?'회피로 피해 무효':b.qte.guard.name+'의 패링 · 피해 무효'):'적 행동 처리 중';
 const info=isMove?'<b>'+a.skill+'</b><span>'+a.hint+'</span>':active?'<b>'+active.title+'</b><span>'+(a.ally?({ult:a.ultimate,skill:a.hint,counter:'방어 성공 후 반격',follow:'아군 공격에 연계',basic:'일반 공격 · 스킬 포인트 +1'}[active.kind]||''):defense)+'</span>':'다음 행동 계산 중';
 $('now').innerHTML='<div class="artname"><span class="tag">'+(b.done?'결과':b.extra?'추가 턴':isMove?'행동 선택':a.ally?'아군 행동':'적 행동')+'</span><strong>'+a.name+'</strong><span class="class">'+(a.role||'적')+'</span><span class="metric">속도 '+a.spd+'</span></div><div class="ability">'+info+'</div><div class="statline">'+(t?'<button class="targetLink" data-sheet="'+t.key+'">표적 <strong>'+t.name+' ↗</strong></button><span>HP <strong>'+nfmt(t.hp)+' / '+nfmt(t.max)+'</strong></span><span>강인도 <strong>'+t.guard+' / '+t.maxGuard+'</strong></span>':'모든 적 격파')+'</div>';
 $('feed').innerHTML=b.log.slice(-5).reverse().map(lineItem).join('')
}
function paintUI(){
 if(rendered===b.version)return;scene.frameScene();$('field').dataset.phase=b.phase;
 rendered=b.version;
 $('round').textContent=b.round+' 라운드';$('av').textContent=b.clock.toFixed(1)+' AV';
 $('sp').innerHTML='<b>SP '+b.sp+'</b>'+Array.from({length:5},(_,i)=>'<i class="'+(i<b.sp?'on':'')+'"></i>').join('');$('sp').title='스킬 포인트 '+b.sp+' / 5';
 const q=b.owner&&b.owner.ally?b.owner:null;
 $('basic').disabled=!b.canUse('basic');$('skill').disabled=!b.canUse('skill');
 $('skillIcon').innerHTML=icon(modelIcon(q?.key));
 $('skill').title=q?q.skill+' · '+q.hint+' (SP −1)':'스킬';
 $('basic').title=q?q.basic+' · SP +1':'일반 공격';
 $('targetHint').textContent=b.phase==='choice'&&['si','da'].includes(q?.key)&&b.partner?'지원 대상  '+b.partner.name+' · 초상화를 눌러 변경':'';
 const cur=b.current;
 $('castbar').textContent=cur&&['cast','resolve'].includes(b.phase)?cur.actor.name+'  /  '+cur.title:b.extra&&b.phase==='choice'?'추가 턴':'';
 drawLabels();dock();if(b.done&&!practice){showOutcome();updateDirty()}
 const pad=$('qte');pad.hidden=!['qte','danger','clash'].includes(b.phase);
 if(!pad.hidden)paintQte();
 else if(pad.className){pad.dataset.stamp='';pad.className='';painted=-Infinity}
}
function missReason(q){return q.attempt===null?({chanceFails:'확률 실패',skipped:'패링 안 함'})[q.verdict]||'미입력':q.attempt<q.from?'너무 빠름':'너무 늦음'}
function paintQte(){
 const el=$('qte'),f=b.current;
 if(!f)return;
 if(b.phase==='danger'){
  el.dataset.stamp='';el.className='nope';$('warning').textContent='패링 불가   ·   '+f.title+'   →   '+(f.area?'아군 전체':f.target.name);return
 }
 const k=b.qte;if(!k)return;
 const ally=f.target,style=b.cfg.parryStyle,contact=b.phase==='clash'&&k.struck;
 const pending=b.phase==='qte'&&k.attempt===null,active=pending&&!b.paused;
 // Only the colour cue highlights the control. A committed input never reveals its result before contact.
 const blink=style==='blink'&&active&&Flow.inWindow(k,b.time);
 const state=contact?(k.method==='dodge'?'dodged':'ok'):!pending?'committed':blink?'live':b.time>k.to?'late':'wind';
 const stamp=style+'-'+state+'-'+ally.id+'-'+f.actor.id+'-'+b.paused+'-'+b.serial+'-'+f.title;
 if(el.dataset.stamp===stamp)return;
 el.dataset.stamp=stamp;el.dataset.style=style;el.className=state;
 // Keep canvas and button transitions on the same animation frame, even on fast displays.
 painted=-Infinity;
 $('parry').disabled=$('dodge').disabled=!active;
 $('relief').innerHTML=portrait(ally.key);
 $('parry').setAttribute('aria-label','패링 · '+ally.name+' · Space'+(blink?' · 지금!':''));
 $('timingHelp').textContent=pending&&state!=='late'?ally.name+' · '+parryStyles[style].name:'';
 $('warning').textContent=contact?(k.method==='dodge'?'회피 성공':'패링 성공')+' · '+ally.name+'   /   피해 0':f.actor.name+'  ·  '+f.title+'  →  '+ally.name;
}
function defend(method='block'){
 if(b.phase!=='qte'||b.paused||b.qte.attempt!==null)return false;
 unlockFX();const ok=b.parry(false,method);
 paintUI();paintQte();scene.draw(0);return ok
}
function range(k,unit){
 const [title,min,max,step,mark]=fields[k],own=Object.hasOwn(draft.heroes[editing],k),who=own?(typeof unit==='string'?unit:editing):'';
 const v=own?draft.heroes[who][k]:draft[k],id='val-'+k+(who?'-'+who:''),name=typeof unit==='string'?units[unit].name+' '+title:title;
 const atts='min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" data-param="'+k+'"'+(who?' data-unit="'+who+'"':'');
 return '<div class="range"><label for="'+id+'">'+name+'</label><span><input id="'+id+'" type="number" inputmode="numeric" '+atts+'><small>'+mark+'</small></span><input type="range" '+atts+' aria-label="'+name+'" style="--v:'+((v-min)*100/(max-min))+'%"></div>'
}
function chooseList(id,options,v,disabled=false){
 return '<select id="'+id+'" '+(disabled?'disabled':'')+'>'+options.map(([val,label])=>'<option value="'+val+'" '+(String(val)===String(v)?'selected':'')+'>'+label+'</option>').join('')+'</select>'
}
function group(title,html,sub=''){return '<section class="group"><h3>'+title+'<span class="sub">'+sub+'</span></h3>'+html+'</section>'}
function line(name,control,id=''){return '<div class="line"><label '+(id?'for="'+id+'"':'')+'>'+name+'</label>'+control+'</div>'}
function pill(id,opts,v){return '<div class="seg">'+opts.map(([k,label])=>'<button data-'+id+'="'+k+'" aria-pressed="'+String(k==v)+'">'+label+'</button>').join('')+'</div>'}
function ranges(...keys){return keys.map(k=>range(k)).join('')}
function toggle(id,label,on){return '<button id="'+id+'" class="toggle" aria-label="'+label+'" aria-pressed="'+String(!!on)+'"></button>'}
function parryOptions(style){
 const options=Object.entries(parryStyles).map(([id,choice])=>
  '<button data-parry-style="'+id+'" aria-pressed="'+(style===id)+'" aria-describedby="styleHint"><i aria-hidden="true"></i>'+choice.name+'</button>').join('');
 return '<div class="seg parryStyles" role="group" aria-label="패링 신호 방식">'+options+'</div>'+
  '<p class="fineprint" id="styleHint" aria-live="polite">'+parryStyles[style].hint+'</p>'+
  '<p class="fineprint styleNote">자동 전투에서는 세 연출의 결과가 같습니다. 연출은 수동으로 비교하세요.</p>'+
  '<div class="parryActions"><button class="subtle" id="practice">'+icon('shield')+'패링 연습</button>'+
  '<button class="subtle" id="compareParry">'+icon('log')+'전투 기록 비교</button></div>'
}
function config(keep=false){
 const host=$('config'),old=host.scrollTop,c=draft;
 const team=c.count===4?[...roles.slice(0,3),c.flex]:roles.slice(0,3);
 let txt='';
 many('[data-tab]').forEach(el=>press(el,el.dataset.tab===tab));
 if(tab==='team'){
  let foes=Array.from({length:c.mobs},(_,j)=>c.first==='mix'?(j%2?'blade':'eye'):c.first==='blade'?(j%2?'eye':'blade'):c.first==='close'?'blade':'eye');
  if(c.boss)foes.splice(Math.floor(c.mobs/2),0,'boss');
  txt+=group('아군 편성',pill('size',[[3,'3인'],[4,'4인']],c.count)+
   '<div class="teamstrip">'+team.map((k,i)=>'<button class="slot" data-profile="'+k+'" title="'+units[k].name+' 기술 정보"><span class="thumb" style="--tone:'+units[k].color+'">'+portrait(k)+'<i>'+(i+1)+'</i></span><span>'+(['딜러','서포터','탱커'][i]||units[k].role)+'</span></button>').join('')+(c.count===3?'<button class="slot" data-size="4" title="4번째 아군 추가"><span class="thumb empty">＋</span><span>인원 추가</span></button>':'')+'</div>'+
   (c.count===4?'<div style="margin-top:12px">'+line('네 번째 슬롯',chooseList('flex',roles.slice(3).map(k=>[k,units[k].name+' · '+units[k].role]),c.flex),'flex')+'</div>':''),c.count+'명');
  const preset=Object.keys(Flow.presets).find(k=>Object.entries(Flow.presets[k]).every(([name,v])=>draft[name]===v));
  txt+=group('적 편성',pill('preset',[['standard','표준'],['raid','보스 단독'],['hard','고난도']],preset)+line('일반 적 수','<div class="stepper"><button data-step="-1" '+(c.mobs<=(c.boss?0:1)?'disabled':'')+' aria-label="적 감소">−</button><b>'+c.mobs+'</b><button data-step="1" '+(c.mobs>=4?'disabled':'')+' aria-label="적 증가">＋</button></div>')+
  line('일반 적 구성',chooseList('first',[['blade','근접 우선'],['mix','원거리 우선'],['close','파수체만'],['ranged','포격체만']],c.first,!c.mobs),'first')+
  line('보스 추가','<button id="bossSwitch" class="toggle" aria-label="균열 집행자 추가" aria-pressed="'+String(c.boss)+'"></button>','bossSwitch')+
  '<div class="formation">'+foes.map(k=>'<button data-profile="'+k+'" title="'+units[k].name+' 패턴" aria-label="'+units[k].name+' 정보">'+thumb(k)+'</button>').join('')+'<span class="sub">총 '+foes.length+'기</span></div><p class="fineprint">'+(c.boss?(preset==='hard'?'적 화력과 체력 강화 · ':preset==='raid'?'보스 HP 290% · ':'')+'집행자 HP '+c.overdrive+'% 이하면 폭주합니다.':'일반 적을 모두 처치하면 승리합니다.')+'</p>');
 }else if(tab==='turn'){
  const spare=roles.filter(k=>!team.includes(k));
  txt+=group('아군 속도',team.map(k=>range('spd',k)).join('')+(spare.length?'<details class="spare"><summary>편성하지 않은 아군</summary>'+spare.map(k=>range('spd',k)).join('')+'</details>':''),'10,000 ÷ 속도 = 턴 간격(AV)');
  txt+=group('적 속도',ranges('mobSpd','bossSpd'),'기본 속도 대비');
  txt+=group('행동 당김과 지연',ranges('advance','delay','breakPush'),'기본 거리 대비');
  txt+=group('라운드',ranges('firstCycle','cycle','limit'));
 }else if(tab==='temp'){
  txt+='<div class="boxhint"><strong>확정 전 임시값</strong><br>캐릭터 능력치와 기술 수치는 턴과 패링을 검토하기 위한 값입니다.</div>';
  txt+=group('아군 개별 능력치','<div class="inline-group">'+thumb(editing)+chooseList('editUnit',roles.map(k=>[k,units[k].name+' · '+units[k].role]),editing)+'</div><div style="margin-top:14px">'+ranges('hp','atk','def')+'</div>');
  txt+=group('일반 적 배율',ranges('mobHp','mobAtk'))+group('보스 배율',ranges('bossHp','bossAtk','overdrive'))+group('그로기',ranges('guard'));
  txt+=group('피해와 회복',ranges('basic','skill','ult','shields','heal','boost'));
  txt+=group('패링 보상 수치',ranges('reward','shieldDef')+(c.rewards?'':'<p class="fineprint">패링 탭에서 패링 보상을 꺼 두어 지금은 적용되지 않습니다.</p>'));
  txt+=group('궁극기',ranges('maxEnergy','energyRate'))+group('시작 자원',ranges('sp','energy'));
 }else{
  txt+=group('방어 방식','<div role="group" aria-label="자동 전투 방어 방식">'+pill('defense',Object.entries(defenses),c.defense)+'</div>'+(c.defense==='chance'?range('assist'):'')+
   '<p class="fineprint">자동 전투에서만 작동합니다. 직접 누른 패링이나 회피가 우선합니다.</p><button class="subtle batchOpen" id="openBatch">'+icon('fast')+'세 방식 반복 비교</button>','자동 전투');
  txt+=group('패링 보상',line('성공 시 역할 보상',toggle('rewardSwitch','패링 보상',c.rewards),'rewardSwitch')+
   '<p class="fineprint">'+(c.rewards?'딜러 · 반격, 에너지, 강인도 감소<br>지원 · 팀 에너지, 1회 확정 회피<br>탱커 · 팀 보호막, 방어 강화':'패링에 성공하면 피해만 0이 됩니다. 임시 보상 수치의 영향을 빼고 비교할 수 있습니다.')+'</p>');
  txt+=group('패링 연출',parryOptions(c.parryStyle),'연습에 바로 적용');
  txt+=group('패링 판정',ranges('tell','parryMs')+'<div id="windowInfo" class="boxhint"></div><p id="windowClip" class="fineprint warnline" role="status"></p><p class="fineprint">공격받는 아군이 직접 막습니다. 연출과 배속을 바꿔도 판정 시간은 같습니다.</p>');
 }
 host.innerHTML=txt;host.scrollTop=keep?old:0;updateDirty()
}
function updateDirty(){
 const diff=JSON.stringify(draft)!==JSON.stringify(state);
 const live=diff&&b.canApply(draft);$('applyLive').hidden=!live;$('apply').innerHTML=icon('reset')+(live?'재시작':diff?'설정 적용 후 재시작':'현재 설정으로 재시작');
 $('changed').classList.toggle('dirty',diff);$('changed').textContent=diff?(live?'즉시 적용 시 HP 비율과 남은 거리를 유지합니다.':draft.parryStyle!==state.parryStyle?'선택한 신호는 재시작 후 전투에 적용됩니다.':'편성·시작 조건은 재시작 후 적용됩니다.'): '현재 구성  ·  아군 '+state.count+'명  /  적 '+(state.mobs+(state.boss?1:0))+'기';
 if($('windowInfo')){
  let widths=[0,1,2].map(level=>{let w=Flow.windowFor(draft,level);return Math.round(w.to-w.from)});
  // The span is cut when it would run past the end of a short wind-up.
  const cutoff=['일반','보스','폭주'].filter((_,level)=>{const w=Flow.windowFor(draft,level);return w.to-w.from<w.span-.5});
  const clip=cutoff.length?'전조가 짧아 판정 폭이 잘립니다: '+cutoff.join(' · ')+'. 전조 시간을 늘리거나 판정 폭을 줄이세요.':'';
  if($('windowClip').textContent!==clip)$('windowClip').textContent=clip;
  $('windowInfo').innerHTML='<strong>실제 성공 구간</strong><br>일반 '+widths[0]+'ms · 보스 '+widths[1]+'ms · 폭주 '+widths[2]+'ms'
 }
}
function setField(el,final=false){
 const k=el.dataset.param;if(!k)return;
 const [,min,max,step]=fields[k];let target=el.dataset.unit?draft.heroes[el.dataset.unit]:draft;
 if(el.value===''&&!final)return;let v=el.value===''?target[k]:Number(el.value);if(!Number.isFinite(v))return;
 v=k==='assist'?assistValue(v):clamp(Math.round(v),min,max);target[k]=v;
 let rng=el.closest('.range').querySelector('[type=range]');rng.value=v;rng.style.setProperty('--v',(v-min)*100/(max-min)+'%');if(final||el.type==='range')el.closest('.range').querySelector('[type=number]').value=v;
 updateDirty()
}
function stats(){
 return '<table><thead><tr><th>아군</th><th>피해</th><th>받은 피해</th><th>흡수</th><th>회복</th><th>궁</th></tr></thead><tbody>'+b.heroes.map(h=>'<tr><td>'+h.name+'</td><td>'+nfmt(h.damage)+'</td><td>'+nfmt(h.taken)+'</td><td>'+nfmt(h.blocked)+'</td><td>'+nfmt(h.healing)+'</td><td>'+h.ultra+'</td></tr>').join('')+'</tbody></table>'
}
function showOutcome(){
 const rec=journal.finish(b,scene.mode);
 const c=b.counters;let title={win:'전투 승리',lose:'전투 패배',limit:'라운드 종료'}[b.done];
 $('end').hidden=false;$('end').innerHTML='<h2 class="'+(b.done==='win'?'':'lose')+'">'+title+'</h2>'+AfterlineRecords.resultLine(journal,rec)+'<div class="summary"><span>라운드<b>'+b.round+'</b></span><span>소비 AV<b>'+b.clock.toFixed(1)+'</b></span><span>패링 / 회피<b>'+c.parries+' / '+c.dodges+'</b></span><span>그로기<b>'+c.breaks+'</b></span></div>'+stats()+'<div class="flex"><button class="subtle" data-result="compare">기록 비교</button><button class="subtle" data-result="log">분석 기록</button><button class="primary" data-result="redo">다시 전투</button><button class="subtle mobile" data-result="settings">설정</button></div>'
}
function dialog(title,txt){
 batchJob?.abort();
 if(!$('modal').open){modalPause=!b.paused;if(!b.done)pause(true)}
 $('modalTitle').textContent=title;$('content').innerHTML=txt;if(!$('modal').open)$('modal').showModal();$('content').scrollTop=0;updateControls()
}
let inspector=null,modelView=null,previewCanvas;
function openUnit(key){
 const a=units[key],h=b.all.find(u=>u.key===key),base=h||draft.heroes[key]||a;
 const moves={blade:'첫 턴과 홀수 턴에는 교차 참격으로 강공격을 하고, 짝수 턴에는 패링할 수 없는 속검을 씁니다.',eye:'광선 포격은 패링할 수 없습니다. 세 번째 턴마다 강공격인 낙하 충격을 사용합니다.',boss:'강공격인 균열의 창을 사용합니다. 세 번째 턴마다 아군 전원에게 패링할 수 없는 미사일을 발사합니다. HP '+b.cfg.overdrive+'% 이하에서 폭주하며 속도 18%, 공격 16%가 증가합니다.'};
 const t=a.role?'<section><p><b>일반 공격 · '+a.basic+'</b><br>단일 피해, SP +1 · 에너지 +23'+(key==='yun'?' · 평타 처치 시 추가 턴 1회. 추가 턴 중에는 재발동하지 않습니다.':'')+'</p><p><b>스킬 · '+a.skill+'</b><br>'+a.hint+' · SP −1 · 에너지 +32</p><p><b>궁극기 · '+a.ult+'</b><br>'+a.ultimate+'</p><p><b>패링 성공</b><br>'+a.parry+'</p></section>':'<section><p><b>공격 패턴</b><br>'+moves[key]+'</p><p>최대 강인도 '+(base.maxGuard||base.guard)+' · 그로기 중 받는 피해 +40%</p></section>';
 dialog(a.name+' · '+(a.role||'적 정보'),'<div class="rules"><div class="compare"><figure><canvas id="artPreview" role="img" aria-label="'+a.name+' 2D 일러스트"></canvas><figcaption>2D 일러스트</figcaption></figure><figure id="modelFigure"><figcaption>3D 모델 · 드래그로 회전</figcaption></figure></div><p class="profileStats">HP '+nfmt(base.max||base.hp)+' · 공격 '+base.atk+' · 방어 '+base.def+' · 속도 '+base.spd+' · 기본 '+(10000/base.spd).toFixed(2)+' AV</p>'+t+'</div>');
 const s=scene.sprites[key],left=$('artPreview');left.width=560;left.height=560;
 const w=Math.min(515,Math.round(526*s.width/s.height)),hh=w*s.height/s.width;
 left.getContext('2d').drawImage(s,(560-w)*.5,550-hh,w,hh);
 let node=$('modelFigure');
 try{
  if(!modelView){
   previewCanvas=document.createElement('canvas');previewCanvas.tabIndex=0;previewCanvas.setAttribute('role','img');previewCanvas.setAttribute('aria-label','3D 모델, 방향키로 회전');
   modelView=new MeshStage(previewCanvas);modelView.resize(280,280,2);
   let drag=null;
   previewCanvas.onpointerdown=e=>{e.preventDefault();previewCanvas.setPointerCapture(e.pointerId);drag=[e.clientX,modelView.turn]};
   previewCanvas.onpointermove=e=>{if(drag)modelView.turn=drag[1]+(e.clientX-drag[0])*6.28/previewCanvas.clientWidth};
   previewCanvas.onlostpointercapture=()=>drag=null;previewCanvas.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();modelView.turn+=e.key==='ArrowRight'?.22:-.22}}
  }
  node.prepend(previewCanvas);
  let center=key==='eye'?140:136;
  inspector={x:center,y:257,h:225,u:{key,ally:!!a.role,slot:0},effort:0,bob:0,tm:0,hit:999,alpha:1};
  modelView.turn=a.role?-1.66:.32;inspectFrame(performance.now())
 }catch{node.textContent='이 기기에서는 3D 보기를 사용할 수 없습니다.'}
}
function inspectFrame(time){
 if(!inspector||!modelView||!$('modal').open)return;
 inspector.tm=time;inspector.bob=Math.sin(time*.002);modelView.draw([inspector],b,scene.motion)
}

function how(){
 dialog('전투 가이드','<div class="rules"><h3>차례와 조작</h3><p>적을 탭하고 일반 공격 또는 스킬을 누르세요. 현재 행동 중인 아군 뒤에서 적진을 봅니다. 피격 시에는 공격 대상, 지원 기술 시전 시에는 아군을 중심으로 전환합니다. 3D에서는 전장의 빈 곳을 좌우로 드래그해 돌려 보고 3D 버튼을 다시 눌러 복원하세요. 일반 공격으로 SP를 얻고 스킬로 1점을 씁니다. 시온과 다온의 차례에는 왼쪽에 보이는 동료 또는 아래쪽 초상화를 눌러 지원 대상을 정합니다.</p><p>초상화 옆 원이 다 차면 궁극기를 예약할 수 있습니다. 적의 강공격 도중 예약한 궁극기는 진행 중인 공격을 처리한 뒤 발동합니다. 추가 공격·반격은 먼저, 나머지 개입은 예약 순서로 처리합니다.</p><h3>패링과 방어</h3><p>적의 강공격을 받는 아군이 직접 방어합니다. 패링(Space)에 성공하면 피해를 막고 자신의 역할 보상을 받습니다. 패링 보상을 끄면 피해만 막습니다. 회피(D 또는 Shift)는 피해만 막습니다. 한 공격에 한 번만 입력할 수 있습니다. 빨간 예고선의 광선·미사일·속검은 패링할 수 없습니다.</p><p>설정의 패링 탭에서 연출을 선택하세요. 금빛 십자가 뜨거나, 줄어드는 원이 기준 띠에 겹치거나, 게이지가 청백색으로 변하며 패링 버튼이 빛나는 순간이 입력 시점입니다. 연출은 연습에 바로 반영되고 본 전투에서는 설정을 적용한 뒤 재시작할 때 바뀝니다. 자동 전투에서는 세 연출의 결과가 같으므로 수동으로 비교하세요.</p><h3>행동 수치와 그로기</h3><p>남은 거리 ÷ 속도가 작은 순으로 행동합니다. 기본 거리는 10,000이고 당김·지연은 기본 거리의 비율입니다. 행동바는 현재 속도의 예상치이므로 강인도 파괴나 스킬로 바뀝니다. 강인도가 0이 되면 적이 지연되고 다음 턴까지 받는 피해가 40% 늘어납니다.</p><h3>자동과 조작키</h3><p>자동 전투 중에도 패링과 궁극기 예약이 가능합니다. 자동으로 패링할지는 패링 탭의 방어 방식(패링 안 함 / 확률 / 항상)으로 정합니다. 방어 방식은 자동 전투에서만 작동하고, 직접 누른 입력이 우선합니다. 아군의 턴에서 직접 공격하면 자동이 해제됩니다. 설정의 편성 탭에서 아군이나 적의 초상화를 누르면 2D와 3D를 나란히 보고 기술을 확인할 수 있습니다.</p><p>Q 일반 공격　E 스킬　1~4 궁극기　Space 패링　D / Shift 회피<br>← → 적 변경　A 자동　X 배속　P 정지　Esc 닫기</p><h3>방어 방식 비교</h3><p>막지 못했을 때 ‘패링 안 함’은 방어 방식에 따라 누르지 않은 것, ‘확률 실패’는 확률 판정에 실패한 것, ‘미입력’은 직접 누르지 않은 것입니다. 패링 탭이나 전투 기록 비교의 반복 비교를 쓰면 세 방식을 여러 판 계산해 시간과 턴을 비교할 수 있습니다.</p><h3>설정과 기록</h3><p>턴 탭은 속도와 라운드, 패링 탭은 방어와 판정, 임시 수치 탭은 확정 전 능력치를 다룹니다. 편성 변경이나 시작 자원은 새 전투에 적용합니다. 수치만 바꾸면 즉시 적용으로 남은 거리와 HP·강인도 비율을 유지할 수 있습니다. 진행 중인 패링 시간은 다음 공격부터, 라운드 길이는 다음 경계부터 바뀝니다. 왼쪽 순서표를 누르면 현재 AV를 비교할 수 있습니다. 전투 기록 전체 보기에서 CSV를 저장할 수 있습니다. 전투 중 나가기 전 필요한 기록을 저장하세요.</p></div>')
}
let batchJob=null;
const batchForm={mode:'complete',runs:100,turns:30,speed:1,seed:1};
// Runs on a copy of the settings being edited. The visible battle and its records are never touched.
function openBatch(){
 const f=batchForm,number=(id,label,min,max)=>'<label for="'+id+'">'+label+'</label><input id="'+id+'" type="number" inputmode="numeric" min="'+min+'" max="'+max+'" step="1" value="'+f[id.slice(5).toLowerCase()]+'">';
 const choice=(id,label,opts,v)=>'<span id="'+id+'Label">'+label+'</span><div role="group" aria-labelledby="'+id+'Label">'+pill(id,opts,v)+'</div>';
 dialog('반복 비교','<section class="batch-view"><p>편집 중인 설정으로 패링 안 함 · 확률 · 항상을 화면 없이 계산합니다. 진행 중인 전투와 기록은 바뀌지 않습니다.</p>'+
  '<div class="batch-form">'+choice('batchmode','방식',[['complete','실제 완료'],['bench','턴 고정']],f.mode)+
  number('batchRuns','방식별 판수',1,1000)+'<div id="turnsRow">'+number('batchTurns','턴 수',1,200)+'</div>'+
  choice('batchspeed','배속',[[1,'1×'],[2,'2×']],f.speed)+number('batchSeed','난수',0,4294967295)+'</div>'+
  '<p class="fineprint" id="batchHint"></p><p class="boxhint">확률 패링 <strong>'+draft.assist+'%</strong> · 패링 보상 <strong>'+(draft.rewards?'켜짐':'꺼짐')+'</strong><br>확률은 패링 탭의 방어 방식에서 ‘확률’을 고르면 바꿀 수 있습니다. 세 방식 모두 같은 판수로 계산합니다. 안 함과 항상은 운의 영향이 없어 모든 판의 결과가 같습니다.</p>'+
  '<div class="flex batch-actions"><button class="primary" id="batchRun">비교 실행</button><button class="subtle" id="batchCancel" hidden>취소</button><button class="subtle" id="batchCSV" disabled>'+icon('download')+'CSV 받기</button></div>'+
  '<div id="batchProgress" hidden><progress id="batchBar" max="1" value="0" aria-label="반복 비교 진행률"></progress><span id="batchCount"></span></div>'+
  '<p id="batchStatus" role="status"></p><div id="batchResult" role="region" aria-label="반복 비교 결과" tabindex="0" hidden></div></section>');
 const host=$('content');let result=null;
 const reflect=()=>{
  $('turnsRow').hidden=f.mode!=='bench';
  $('batchHint').textContent=f.mode==='bench'?'HP가 줄지 않는 상태로 같은 턴 수를 진행합니다.'+(draft.rewards?' 패링 시간만 비교하려면 패링 보상을 끄세요.':''):'승패가 날 때까지 진행합니다. 시간은 승리한 판의 중앙값입니다.';
  for(const el of many('[data-batchmode]',host))press(el,el.dataset.batchmode===f.mode);
  for(const el of many('[data-batchspeed]',host))press(el,+el.dataset.batchspeed===f.speed)
 };
 const read=()=>{for(const [id,k] of [['batchRuns','runs'],['batchTurns','turns'],['batchSeed','seed']]){
  const el=$(id);if(el.value!==''&&Number.isFinite(+el.value))f[k]=clamp(Math.round(+el.value),+el.min,+el.max);el.value=f[k]
 }};
 const busy=on=>{
  $('batchRun').hidden=on;$('batchCancel').hidden=!on;$('batchProgress').hidden=!on;$('batchCSV').disabled=on||!result;
  for(const el of many('.batch-form button,.batch-form input',host))el.disabled=on
 };
 for(const el of many('[data-batchmode]',host))el.onclick=()=>{f.mode=el.dataset.batchmode;reflect()};
 for(const el of many('[data-batchspeed]',host))el.onclick=()=>{f.speed=+el.dataset.batchspeed;reflect()};
 for(const el of many('.batch-form input',host))el.onchange=read;
 $('batchCancel').onclick=()=>batchJob?.abort();
 $('batchCSV').onclick=()=>{if(result)download('csv',AfterlineBatch.csv(result))};
 $('batchRun').onclick=async()=>{
  read();const job=batchJob=new AbortController(),view=$('batchResult'),live=()=>batchJob===job&&view.isConnected;
  result=null;view.hidden=true;$('batchStatus').textContent='계산 중입니다.';$('batchBar').value=0;$('batchCount').textContent='';
  busy(true);$('batchCancel').focus();let message;
  try{
   const done=await AfterlineBatch.run(clone(draft),{...f,signal:job.signal,onProgress:(n,total)=>{
    if(live()){$('batchBar').max=total;$('batchBar').value=n;$('batchCount').textContent=n+' / '+total+'판'}
   }});
   if(!live())return;
   result=done;message='계산을 마쳤습니다. '+(done.mode==='bench'?'턴 고정 '+done.turns+'턴':'실제 완료')+' · 방식별 '+done.runs+'판 · 확률 '+done.assist+'% · '+done.speed+'배속 · 난수 '+done.seed;
   view.innerHTML=AfterlineBatch.view(done);view.hidden=false
  }catch(e){
   if(!live())return;
   message=e.name==='AbortError'?'취소했습니다. 결과는 남기지 않았습니다.':'계산하지 못했습니다. '+e.message
  }
  batchJob=null;busy(false);$('batchStatus').textContent=message;if($('modal').open)$('batchRun').focus({preventScroll:true})
 };
 reflect()
}
function compareRuns(base=0,focus=false){
 dialog('전투 기록 비교',AfterlineRecords.comparison(journal,base));
 const select=$('compareBase');
 ($('content').querySelector('.rec-top>div')||$('content').querySelector('.record-empty')).insertAdjacentHTML(select?'afterbegin':'beforeend','<button class="subtle" id="batchFromRecords">반복 비교</button>');
 $('batchFromRecords').onclick=openBatch;
 if(!select)return;
 select.onchange=()=>compareRuns(+select.value,true);
 for(const el of many('[data-base]',$('content')))el.onclick=()=>compareRuns(+el.dataset.base,true);
 $('runsCSV').onclick=()=>download('csv',journal.csv());
 $('runsJSON').onclick=()=>download('json',JSON.stringify({version:4,records:journal.entries},null,2));
 if(focus)select.focus({preventScroll:true})
}
function history(){
 let z=b.counters;
 dialog('전투 기록','<div class="statline"><span>누적 피해 <strong>'+nfmt(z.damage)+'</strong></span><span>패링 <strong>'+z.parries+'</strong></span><span>회피 <strong>'+z.dodges+'</strong></span><span>기회 <strong>'+z.windows+'</strong></span><span>그로기 <strong>'+z.breaks+'</strong></span></div><div style="overflow:auto;margin:12px 0">'+stats()+'</div><div class="flex history-actions"><button class="subtle" id="compareLog">기록 비교</button><button class="subtle" id="csv">'+icon('download')+'기록 CSV</button><button class="subtle" id="json">'+icon('download')+'설정과 결과 JSON</button></div><div class="history">'+[...b.log].reverse().map(lineItem).join('')+'</div>');
 $('compareLog').onclick=()=>compareRuns();
 $('csv').onclick=()=>download('csv','\ufeff라운드,AV,구분,내역\r\n'+b.log.map(v=>[v.round,v.av,v.kind,'"'+v.msg.replaceAll('"','""')+'"'].join(',')).join('\r\n'));
 $('json').onclick=()=>download('json',JSON.stringify({version:4,elapsedMs:journal.elapsed(b),record:journal.run?.entry||null,seed:b.seed,spent:b.spent,config:b.cfg,outcome:b.done||'진행 중',clock:b.clock,round:b.round,statistics:b.counters,settingsHistory:b.settingsHistory,units:b.all,events:b.log},null,2))
}
function download(ext,body){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:ext==='csv'?'text/csv;charset=utf-8':'application/json'}));a.download='잔향선_'+Date.now()+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function drawer(open){
 if(open){drawerPause=!b.paused;pause(true);document.body.classList.add('show-panel');$('backdrop').hidden=false;$('play').inert=true;$('exitSettings').focus()}
 else{document.body.classList.remove('show-panel');$('backdrop').hidden=true;$('play').inert=false;if(drawerPause)pause(false);drawerPause=false}
 updateControls()
}
let practice=null;
function openPractice(){
 if(practice)return;
 const keys=['yun','si','tae'];if(draft.count===4)keys.push(draft.flex);
 const level=chooseList('tier',[[0,'일반 강공격'],[1,'보스'],[2,'보스 폭주']],0);
 const member=chooseList('trialTarget',keys.map(k=>[k,units[k].name+' · '+units[k].role]),keys[0]);
 const style=parryStyles[draft.parryStyle];
 dialog('패링 연습 · '+style.name,'<div class="rules" id="trialIntro"><h3>'+style.hint+'</h3><p>공격마다 한 번 입력할 수 있습니다. 패링은 Space, 회피는 D 또는 Shift입니다. 화면 버튼도 사용할 수 있습니다.</p><div class="trainingOptions">'+line('공격 유형',level,'tier')+line('공격 대상',member,'trialTarget')+'</div><p id="demoWindow"></p><p class="muted">선택한 아군이 계속 직접 방어합니다. 판정 중앙보다 빠르면 −, 늦으면 +로 표시합니다. 연습 중에는 자동 패링을 끄고 본 전투의 진행 상황과 기록을 보존합니다.</p><button class="primary" id="testPad">'+icon('shield')+'연습 시작</button></div>');
 const refresh=()=>{
  const opt=Flow.windowFor(draft,Number($('tier').value));
  $('demoWindow').textContent=units[$('trialTarget').value].name+'의 방어  ·  성공 구간 '+Math.round(opt.to-opt.from)+'ms'
 };
 refresh();$('tier').onchange=$('trialTarget').onchange=refresh;
 $('testPad').onclick=()=>{
  const mobile=document.body.classList.contains('show-panel');
  const wasPaused=mobile?!drawerPause:!modalPause;
  practice={saved:b,paused:wasPaused,cfg:clone(draft),level:+$('tier').value,target:$('trialTarget').value,
    count:0,good:0,streak:0,dodges:0,early:0,late:0,missed:0,last:'첫 공격 대기',wait:0};
  modalPause=false;$('modal').close();
  if(mobile){drawerPause=false;drawer(false)}
  document.body.classList.add('training');$('trainer').hidden=false;
  $('panel').inert=true;$('openSettings').disabled=true;
  $('trainingTitle').textContent=style.name+' · '+units[practice.target].name;
  $('field').scrollIntoView({block:'nearest'});newTrial()
 }
}
function newTrial(){
 const p=practice;
 const conf={...p.cfg,mobs:p.level===0?1:0,boss:p.level>0,first:'close',defense:'none',rewards:true};
 b=new Battle(conf);b.done=null;b.log=[];b.queue=[];b.auto=false;b.speed=1;
 Object.keys(b.counters).forEach(k=>b.counters[k]=0);
 for(const u of b.all){u.turns=0;u.dist=10000}
 const attacker=b.foes[0],target=b.heroes.find(u=>u.key===p.target);
 attacker.turns=1;attacker.phase2=p.level===2;
 b.clock=0;b.round=1;b.next=b.cfg.firstCycle;b.owner=attacker;b.current=null;b.emit=onEvent;b.selected=attacker;b.partner=null;
 p.wait=0;p.recorded=false;
 b.beginFoe(attacker,target);
 rendered=-1;$('pops').replaceChildren();$('end').hidden=true;$('qte').dataset.stamp='';
 scene.reset();buildField();updateControls();paintUI();
 showTrial(p)
}
function showTrial(p){
 $('trainingRecord').textContent=p.last+' · 패링 '+p.good+'/'+p.count+' · 회피 '+p.dodges+(p.streak>1?' · '+p.streak+'연속':'')
}
function practiceTick(ms){
 const p=practice;if(!p||b.paused)return;
 if(b.phase==='between'||b.done){
  p.wait+=ms;if(p.wait>540)newTrial();return
 }
 // resolveFoe clears qte on impact. Keep its original values until the contact frame is rendered.
 const q=b.qte;
 b.tick(ms);
 if(p.recorded||!q||(!q.struck&&b.qte===q))return;
 p.count++;p.recorded=true;
 if(q.succeed){
  if(q.method==='dodge'){p.dodges++;p.streak=0;p.last='회피 성공'}
  else{p.good++;p.streak++;p.last='패링 성공'}
 }else{
  if(q.attempt===null)p.missed++;else if(q.attempt<q.from)p.early++;else p.late++;
  p.last=missReason(q);p.streak=0
 }
 if(q.attempt!==null)p.last+=' '+(q.offset>0?'+':'')+q.offset+'ms';
 showTrial(p)
}
function exitPractice(){
 if(!practice)return;
 let p=practice;practice=null;
 b=p.saved;b.paused=p.paused;track();
 $('panel').inert=false;$('openSettings').disabled=false;
 document.body.classList.remove('training');$('trainer').hidden=true;$('end').hidden=true;$('pops').replaceChildren();$('qte').dataset.stamp='';
 rendered=-1;scene.reset();buildField();paintUI();updateControls();updateDirty();
 toast('연습 종료 · 패링 '+p.good+' · 회피 '+p.dodges+' · 빠름 '+p.early+' · 늦음 '+p.late+' · 미입력 '+p.missed)
}
function bind(){
 let rot=null;
 $('field').addEventListener('pointerdown',e=>{
  if(scene.mode!==3||e.target.closest('button')||b.phase==='qte'||b.done||b.paused)return;
  rot={i:e.pointerId,x:e.clientX,a:scene.models.turn};$('field').setPointerCapture(e.pointerId)
 });
 $('field').addEventListener('pointermove',e=>{if(rot&&rot.i===e.pointerId)scene.models.turn=rot.a+(e.clientX-rot.x)*5.6/scene.w});
 $('field').addEventListener('lostpointercapture',()=>rot=null);
 for(const id of ['basic','skill','speed','auto','pause'])$(id).onclick=()=>control(id);
 $('replay').onclick=()=>control('retry');$('resume').onclick=()=>pause(false);
 many('[data-mode]').forEach(el=>el.onclick=()=>setView(+el.dataset.mode));
 audioButton();
 document.addEventListener('pointerdown',unlockFX,{capture:true});
 document.addEventListener('keydown',unlockFX,{capture:true});
 $('sound').onclick=()=>{sound=!sound;save('fx',sound?'on':'off');audioButton();if(sound){unlockFX();spark()}else if(audio)audio.suspend().catch(()=>{})};
 $('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('브라우저에서 전체 화면을 지원하지 않습니다.')}};
 $('timeline').onclick=()=>{
  const queue=b.queue.map(z=>z.actor.name+' · '+({ult:'궁극기',follow:'추가 공격',counter:'반격',extra:'추가 턴'})[z.kind]);
  const data=b.all.filter(alive).sort((a,b0)=>b.compare(a,b0)),mx=Math.max(1,...data.map(u=>b.av(u)));
  dialog('행동 수치 · '+b.clock.toFixed(1)+' AV','<div class="rules"><div class="line">라운드 '+b.round+' · 다음 경계까지 '+(b.next-b.clock).toFixed(2)+' AV</div><div class="boxhint">현재 턴 주체　'+(b.owner?.name||'전환 중')+'<br>대기 중인 개입　'+(queue.join(' → ')||'없음')+'</div><div class="avGrid key"><span>유닛</span><span>속도</span><span>남은 거리</span><span>행동 수치</span></div>'+data.map(a=>'<div class="avGrid"><strong style="color:'+a.color+'">'+a.name+'</strong><span>'+a.spd+'</span><span>'+nfmt(a.dist)+'</span><b>'+b.av(a).toFixed(2)+'</b><i style="width:'+100*b.av(a)/mx+'%;background:'+a.color+'"></i></div>').join('')+'<p class="muted">남은 거리 ÷ 현재 속도 = 남은 AV. 작은 값부터 차례가 옵니다. 일반 행동이 확정되면 그 유닛의 다음 대기가 시작됩니다. 추가 공격이나 예약된 궁극기는 별도로 처리됩니다.</p></div>')
 };
 $('now').onclick=e=>{let btn=e.target.closest('[data-sheet]');if(btn)openUnit(btn.dataset.sheet)};
 $('history').onclick=history;$('help').onclick=how;$('openSettings').onclick=()=>drawer(true);$('exitSettings').onclick=$('backdrop').onclick=()=>drawer(false);
 $('dismiss').onclick=()=>$('modal').close();
 $('modal').addEventListener('close',()=>{inspector=null;batchJob?.abort();if(modalPause&&!document.body.classList.contains('show-panel'))pause(false);modalPause=false;updateControls()});
 $('modal').onclick=e=>{if(e.target===$('modal')){let r=$('modal').getBoundingClientRect();if(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom)$('modal').close()}};
 $('targets').onclick=e=>{let btn=e.target.closest('[data-id]');if(btn){b.choose(b.find(btn.dataset.id));tone(500,650,.08,.025)}};
 $('party').onclick=e=>{let el=e.target.closest('button');if(!el)return;const id=el.dataset.ult||el.dataset.hero,a=b.find(id);if(!a)return;
  if(el.dataset.ult)requestUlt(a);else if(b.phase==='qte'||b.phase==='clash'||practice)return;else if(b.canAssist(a))b.choose(a);else openUnit(a.key)};
 for(const [id,kind] of [['parry','block'],['dodge','dodge']]){
  $(id).addEventListener('pointerdown',e=>{if(e.button!==0||b.phase!=='qte')return;e.preventDefault();defend(kind)});
  $(id).onclick=e=>{if(e.detail===0)defend(kind)}
 }
 $('exitTraining').onclick=exitPractice;
 many('[data-tab]').forEach(el=>el.onclick=()=>{tab=el.dataset.tab;config()});
 $('config').onclick=e=>{
  let el=e.target.closest('button');if(!el)return;
  const d=el.dataset;
  if(d.parryStyle&&Object.hasOwn(parryStyles,d.parryStyle)){
   draft.parryStyle=d.parryStyle;
   many('[data-parry-style]',$('config')).forEach(btn=>press(btn,btn===el));
   $('styleHint').textContent=parryStyles[d.parryStyle].hint;
   updateDirty();return
  }
  if(el.id==='compareParry')return compareRuns();
  if(el.id==='practice')return openPractice();
  if(el.id==='openBatch')return openBatch();
  if(d.defense&&Object.hasOwn(defenses,d.defense)){draft.defense=d.defense;config(true);$('config').querySelector('[data-defense="'+d.defense+'"]').focus({preventScroll:true});return}
  if(el.id==='rewardSwitch'){draft.rewards=!draft.rewards;config(true);$('rewardSwitch').focus({preventScroll:true});return}
  if(d.profile)return openUnit(d.profile);
  if(d.preset){Object.assign(draft,Flow.presets[d.preset]);config(true);return}
  if(d.size)draft.count=Number(d.size);
  if(d.step)draft.mobs=clamp(draft.mobs+Number(d.step),draft.boss?0:1,4);
  if(el.id==='bossSwitch'){draft.boss=!draft.boss;if(!draft.boss)draft.mobs=Math.max(1,draft.mobs)}
  config(true)
 };
 $('config').oninput=e=>setField(e.target);
 $('config').onchange=e=>{
  let el=e.target;if(el.dataset.param)return setField(el,true);
  if(el.id==='editUnit')editing=el.value;
  else if(['first','flex'].includes(el.id))draft[el.id]=el.value;
  config(true)
 };
 $('rest').onclick=()=>{draft=defaults();config();toast('기본값을 불러왔습니다. 적용하면 다시 시작합니다.')};
 $('applyLive').onclick=()=>{
  if(!b.apply(draft))return updateDirty();
  track();
  state=clone(draft);save('config',JSON.stringify({version:3,cfg:state}));
  if(document.body.classList.contains('show-panel'))drawer(false);
  updateDirty();updateControls();paintUI();toast('수치 반영 · 진행 중인 판정 시간은 유지')
 };
 $('apply').onclick=()=>{
  if(document.body.classList.contains('show-panel'))drawer(false);
  state=clone(draft);save('config',JSON.stringify({version:3,cfg:state}));start();toast('새 설정 적용 완료')
 };
 $('end').onclick=e=>{
  let k=e.target.closest('button')?.dataset.result;
  if(k==='redo')start();if(k==='compare')compareRuns();if(k==='log')history();if(k==='settings')drawer(true)
 };
 window.addEventListener('keydown',e=>{
  if(practice&&e.key==='Escape'&&!$('modal').open){e.preventDefault();exitPractice();return}
  if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||$('modal').open)return;
  if(e.key==='Escape'&&document.body.classList.contains('show-panel'))return drawer(false);
  if(e.target.matches('input,select,textarea')||document.body.classList.contains('show-panel')||b.done)return;
  let k=e.key.toLowerCase();
  if(['qte','clash'].includes(b.phase)&&(e.code==='Space'||e.code==='KeyD'||k==='shift'||k===' ')){
   e.preventDefault();if(b.phase==='qte')defend(e.code==='KeyD'||k==='shift'?'dodge':'block');return
  }
  if(k==='p')return control('pause');
  if(b.paused)return;
  if('1234'.includes(k)&&k.length===1)return requestUlt(b.heroes[+k-1]);
  if(['arrowleft','arrowright'].includes(k)){
   e.preventDefault();let t=b.living(false),j=t.indexOf(b.target());b.choose(t[(j+(k==='arrowleft'?-1:1)+t.length)%t.length]);return
  }
  let m={q:'basic',e:'skill',a:'auto',x:'speed'}[k];if(m)control(m)
 });
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&!b.paused&&!b.done){pausedByHide=true;pause(true)}
  else if(!document.hidden&&pausedByHide){pausedByHide=false;updateControls()}
 });
 new ResizeObserver(()=>{if(!touch()&&document.body.classList.contains('show-panel'))drawer(false);scene.resize();place();rendered=-1;scene.draw(0)}).observe($('field'))
}
let last=0,painted=0;
function frame(now){
 let dt=last?Math.min(90,now-last):0;last=now;
 if(inspector)inspectFrame(now);if(practice)practiceTick(dt);else b.tick(dt);paintUI();if(b.phase==='qte')paintQte();
 if(now-painted>=(b.paused||b.done?180:b.phase==='choice'&&!b.auto?31:15)){scene.draw(Math.min(110,now-painted));painted=now}
 requestAnimationFrame(frame)
}
async function main(){
 mountIcons();scene=new BattleScene(()=>b);await scene.prepare();start();config();bind();setView(+(safeRead('mode')||2)===3?3:2);
 scene.draw(0);$('initial').hidden=true;ready=true;journal.watch(b,scene.mode);requestAnimationFrame(frame);
}
main().catch(e=>{console.error(e);$('initial').textContent='전장 로드 실패 · 단일 HTML 파일 또는 실행.cmd를 이용하세요. '+e.message});
})();
