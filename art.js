/* Texture preparation and scene composition. All source files remain untouched. */
'use strict';
(() => {
const {clamp,alive}=Flow,pi=Math.PI,tau=2*pi;
const canvas=(w,h)=>{let c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c};
const load=async src=>{let im=new Image();im.src=src;await im.decode();return im};
function cut(im,x,y,w,h,width=0){
 let c=canvas(width||w,(width||w)*h/w),g=c.getContext('2d');g.imageSmoothingQuality='high';
 g.drawImage(im,x,y,w,h,0,0,c.width,c.height);return c
}
function keySheet(src,magenta){
 let orig=cut(src,0,0,src.width,src.height),ctx=orig.getContext('2d',{willReadFrequently:true}),w=src.width,h=src.height,pixels=ctx.getImageData(0,0,w,h),p=pixels.data;
 if(!magenta&&p[3]>210&&p[0]>200&&p[1]<60&&p[2]>200)magenta=true;
 if(magenta)for(let i=0;i<p.length;i+=4){
  let r=p[i],g=p[i+1],b=p[i+2],s=Math.min(r,b)-g;
  if(s>42&&r>96&&b>95&&Math.abs(r-b)<116){
   let matte=clamp((s-44)/185,0,1);
   p[i+3]=Math.round((1-matte)*p[i+3]);
   p[i]=Math.max(0,(r-matte*250)/Math.max(.01,1-matte));
   p[i+1]=Math.min(255,g/Math.max(.1,1-matte));
   p[i+2]=Math.max(0,(b-matte*250)/Math.max(.01,1-matte));
  }
 }
 ctx.putImageData(pixels,0,0);
 // Trace transparent gaps on each scanline so trailing cloth can extend into an adjacent column.
 const seam=(ratio)=>{
  let center=Math.round(w*ratio),start=center-Math.floor(w*.072),n=Math.floor(w*.144);
  let cost=new Float32Array(n),temp=new Float32Array(n),back=new Int8Array(n*h);
  for(let y=0;y<h;y++){
   for(let i=0;i<n;i++){
    let low=cost[i],step=0;
    for(let d=-3;d<=3;d++)if(i+d>=0&&i+d<n&&cost[i+d]+Math.abs(d)*.14<low){low=cost[i+d]+Math.abs(d)*.14;step=d}
    const I=(y*w+start+i)*4;
    temp[i]=low+Math.pow((start+i-center)/n,2)*.3+Math.min(64,p[I+3])*.4+p[I+3]*.05;
    back[y*n+i]=step
   }
   const swap=cost;cost=temp;temp=swap
  }
  let i=cost.indexOf(Math.min(...cost)),ans=new Int32Array(h);
  for(let y=h-1;y>=0;y--){ans[y]=i+start;i+=back[y*n+i]}return ans
 };
 let cuts=[new Int32Array(h),seam(.3333),seam(.66667),new Int32Array(h).fill(w)];
 return [0,1,2].map(k=>{
  let x0=w,x1=0,y0=h,y1=0;
  for(let y=0;y<h;y++)for(let x=cuts[k][y];x<cuts[k+1][y];x++)if(p[(y*w+x)*4+3]>120){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  let cw=x1-x0+1,ch=y1-y0+1,c=canvas(cw,ch),cc=c.getContext('2d'),f=cc.createImageData(c.width,c.height);
  for(let y=y0;y<=y1;y++){let l=Math.max(x0,cuts[k][y]),r=Math.min(x1+1,cuts[k+1][y]);if(r>l)f.data.set(p.subarray((y*w+l)*4,(y*w+r)*4),((y-y0)*cw+l-x0)*4)}
  cc.putImageData(f,0,0);c.bounds=[x0,y0,x1,y1];return c
 })
}
const spec={yun:[0,.57,.16,.43],si:[1,.60,.235,.43],tae:[2,.65,.108,.37],lee:[3,.58,.132,.45],da:[4,.61,.124,.47],ryu:[5,.58,.126,.425],blade:[6,.416,.205,.41],eye:[7,.43,.494,.86],boss:[8,.514,.315,.46]};
function spellfx(f,scene,b,q,prog){
 const o=scene.points[q.actor.id],d=scene.points[q.target?.id];if(!o||!d)return;
 const enemy=!q.actor.ally,color=enemy?'#ff693e':q.actor.color;
 const ox=o.x+o.h*(enemy?-.18:.218),oy=o.y-o.h*(o.focus?.756:.62),dx=d.x,dy=d.y-d.h*.51;
 const x=(p)=>ox+(dx-ox)*p,y=(p)=>oy+(dy-oy)*p;
 const t=scene.time*.001;
 f.save();f.lineCap='round';f.globalCompositeOperation='lighter';
 function line(x0,y0,x1,y1,tone,lw=2){f.strokeStyle=tone;f.lineWidth=lw;f.beginPath();f.moveTo(x0,y0);f.lineTo(x1,y1);f.stroke()}
 function circle(cx,cy,r,tone,w=1.6){f.strokeStyle=tone;f.lineWidth=w;f.beginPath();f.arc(cx,cy,Math.max(1,r),0,tau);f.stroke()}
 function halo(cx,cy,r,tone){
  let bg=f.createRadialGradient(cx,cy,0,cx,cy,Math.max(1,r));bg.addColorStop(0,tone);bg.addColorStop(.2,tone+'aa');bg.addColorStop(1,tone+'00');f.fillStyle=bg;f.fillRect(cx-r,cy-r,2*r,2*r)
 }
 const heavy=q.kind==='heavy'||q.kind==='swift',m=clamp((prog-.22)/.78,0,1);
 if(enemy&&q.kind==='laser'){
  const heat=Math.pow(prog,1.4);halo(o.x,o.y-.48*o.h,o.h*(.19+heat*.4),'#ff9641');
  for(let i=0;i<3;i++){
   f.globalAlpha=.25+.35*m;circle(o.x,o.y-o.h*.48,o.h*(.09+.25*((t+i/3)%1)),'#ffbc62',2)
  }
  if(prog>.7){const sw=Math.min(1,(prog-.7)*7);f.globalAlpha=.75;
   for(let w of [15,7,2]){line(o.x,o.y-o.h*.48,dx,dy,w>8?'#da2c1252':w>3?'#ff512c':'#fff7c9',sw*w)}
   halo(dx,dy,d.h*.21,'#fe9151')
  }
 }else if(enemy&&q.kind==='missile'){
  for(const v of b.living(true)){
   let p=scene.points[v.id];if(!p||p.off)continue;for(let j=0;j<2;j++){
    const path=(s)=>[ox+(p.x-ox)*s+(j-.5)*.12*p.h,oy+(p.y-.48*p.h-oy)*s-Math.sin(s*pi)*scene.h*(.25+j*.047)];
    const loc=clamp(prog*1.23-j*.09,0,1),a=path(loc);
    for(let i=0;i<10;i++){let st=path(Math.max(0,loc-i*.019)),en=path(Math.max(0,loc-(i+1)*.019));line(...st,...en,'rgba(255,119,47,'+(1-i/10)+')',3.6-i*.32)}
    halo(a[0],a[1],13,'#ff7432');line(...a,...path(Math.max(0,loc-.035)),'#ffeacd',3)
   }
  }
 }else if(heavy){
  let z=Math.max(0,(prog-.42)/.58);halo(ox,oy,o.h*.35*prog,q.kind==='heavy'?'#45a7e9':'#f93b16');
  if(z>.5){
   f.save();f.translate(dx,dy);
   f.globalAlpha=clamp((z-.5)*3,0,1);
   if(q.actor.key==='boss'){
    let end=clamp((z-.5)*2,0,1),mx=(ox-dx)*(1-end),my=(oy-dy)*(1-end);line(ox-dx,oy-dy,mx,my,'#ffbb55',4.5);halo(mx,my,26,'#ff8055')
   }else{
    for(let s of [-1,1]){f.beginPath();f.moveTo(s*d.h*.38,-d.h*.36);f.quadraticCurveTo(-s*.09*d.h,-.06*d.h,-s*.37*d.h,.32*d.h);f.lineWidth=3.2;f.strokeStyle='#ffdfb7';f.stroke()}
   }f.restore()
  }
 }else if(!enemy&&q.kind!=='ult'){
  if(q.actor.key==='yun'){
   let p=clamp(.16+prog*.76,0,1);
   halo(ox,oy,o.h*.17,'#52a4ff');circle(ox,oy,o.h*.09*(.45+prog),'#88d5ff',1.4);
   for(let j=0;j<3;j++){
    let centerx=x(p),centery=y(p),rot=t*6+j*tau/3;
    f.beginPath();
    for(let i=0;i<=19;i++){
     let v=i/19,angle=rot+v*1.7;
     let a=x(p*(.36+v*.64))+Math.sin(angle)*o.h*.02,b0=y(p*(.36+v*.64))+Math.cos(angle)*o.h*.08;
     if(i===0)f.moveTo(a,b0);else f.lineTo(a,b0)
    }
    f.strokeStyle=j?'#479dff99':'#b6f3ff';f.lineWidth=q.kind==='skill'?3.5:1.5;f.stroke();
    halo(centerx,centery,o.h*.055,'#59a6ff')
   }
  }else if(q.actor.key==='si'&&q.kind==='skill'){
   const r=d.h*.34*(.68+.32*prog);f.translate(dx,dy);f.rotate(-t*2);f.globalAlpha=.75;
   circle(0,0,r,'#fcce76',2);circle(0,0,r*.75,'#bd96ff',1.5);
   for(let j=0;j<12;j++){f.rotate(pi/6);line(0,-.97*r,0,-.83*r,'#fff1b6',1.8)}
   line(0,0,0,-.65*r,'#ffcb85',2);line(0,0,r*.52,0,'#ffcb85',2)
  }else if(q.actor.key==='tae'&&q.kind==='skill'){
   for(const u of b.living(true)){
    let p=scene.points[u.id],r=p.h*(.18+.28*m);if(p.off)continue;
    f.save();f.translate(p.x,p.y-p.h*.47);f.globalAlpha=.76;
    f.beginPath();for(let j=0;j<7;j++){let a=tau*j/6;f.lineTo(Math.sin(a)*r*.76,Math.cos(a)*r)}f.closePath();
    f.fillStyle='#61cdff32';f.fill();f.strokeStyle='#9bfaff';f.lineWidth=2;f.stroke();f.restore()
   }
  }else if(q.actor.key==='ryu'&&prog>.48){
   let p=clamp((prog-.48)*2.8,0,1);line(ox,oy,x(p),y(p),'#ff6e58',1.7);halo(ox,oy,21,'#ff9b26')
  }else halo(x(m),y(m)-Math.sin(pi*m)*.1*d.h,d.h*.17,color)
 }
 f.restore()
}

// The battle clock is the only source for cue timing. A lunge never carries a cue.
const sat=v=>clamp(v,0,1),smooth=v=>{v=sat(v);return v*v*(3-2*v)},morph=(a,b,p)=>a+(b-a)*p;
function defenseShot(scene,b){
 const a=b.current,k=b.qte,hit=b.phase==='clash';
 if(!a||!k||(!hit&&b.phase!=='qte'))return null;
 const {w,h,points:ps,motion}=scene,src=ps[a.actor.id],hero=ps[a.target.id];
 if(!src||!hero)return null;
 const t=hit?k.attempt:b.time,life=hit?b.time:0,after=hit?life-k.contact:-1;
 const dodge=k.method==='dodge',portrait=w/h<1.09,scale=motion?1:0;
 const pending=!hit&&k.attempt===null&&t<=k.to;
 const style=b.cfg.parryStyle,live=pending&&Flow.inWindow(k,t);
 const signal=pending&&(live||style==='ring'||style==='blink');
 // Success moves into a short, clean approach immediately. A miss advances only after the window closes.
 const contact=hit&&k.struck&&after>=0;
 const pull=contact?smooth((after-(dodge?80:190))/(dodge?310:362)):0;
 const enter=hit?smooth(life/k.contact):0;
 const dash=hit?enter*(1-.89*pull):smooth((t-k.to)/(k.total-k.to));
 const coil=smooth(t/k.from)*(1-dash);
 const unit=Math.min(h,w/1.46),drone=a.actor.key==='eye';
 const agH=unit*(a.actor.key==='boss'?.606:drone?.366:.512);
 const contactX=w*(portrait?.483:.493),contactY=h*(portrait?.444:.535);
 const shiftX=src.x+coil*w*.014*scale,shiftY=src.y-.014*h*coil*scale;
 const endpoint=contactX+agH*(scene.mode===3?.19:.20);
 const foeH=morph(src.h,agH,dash);
 const posX=morph(shiftX,endpoint,dash),posY=morph(shiftY,contactY+agH*(drone?.42:.50),dash)-Math.sin(dash*pi)*.044*unit*scale;
 const reflect=contact?Math.sin(sat((after-68)/430)*pi):0;
 const rapid=enter*(1-.94*pull);
 const zoom=motion&&contact?1+rapid*(dodge?.115:.236)+.034*Math.exp(-after/180):1;
 const kick=motion&&contact?Math.exp(-after/60)*(dodge?2:6):0;
 const guardX=morph(hero.x,w*(portrait?.29:.336),rapid),guardY=morph(hero.y,h*(portrait?.689:.89),rapid);
 const place=p=>{
  const a1={...p};
  if(p.u===a.actor){
   Object.assign(a1,{x:posX,y:posY,ground:posY+(drone?.33*foeH:0),h:foeH,tilt:(.14*coil-.21*dash+.068*reflect)*scale,wind:coil,drive:dash});
  }else if(hit&&p.u===a.target){
   const evade=dodge?rapid:0;
   Object.assign(a1,{x:guardX-evade*w*(portrait?.047:.127),y:guardY-evade*h*.025,h:hero.h*(1-.055*evade),tilt:(dodge?-.20:.09)*rapid*scale,focus:true});
  }else if(hit){a1.alphaScale=(p.alphaScale||1)*(1-.8*rapid)}
  return a1
 };
 return {hit,signal,style,live,contact,dodge,t,after,rapid,contactX,contactY,scale,kick,zoom,place,unit,
         anchor:src,origin:{x:posX,y:posY,h:foeH},drone}
}

// The outer circle enters the band at "from", meets the center line at "mid",
// and exits at "to". The halves can differ when the engine caps a long window.
function drawTimingRing(g,scene,shot,k){
 const {origin:p,unit:u,t,live}=shot,x=p.x,y=p.y-p.h*(shot.drone?.48:.54);
 // Size against the stationary slot, reserving space for the wind-up.
 // Recomputing from the bobbing sprite would shrink the target band at the edges.
 const home=shot.anchor,reach=(scene.w*.014+home.h*.02)*shot.scale;
 const room=Math.min(home.x,scene.w-home.x-reach,home.y-home.h*.6,scene.h-home.y+home.h*.4)-5;
 const r=Math.max(10,Math.min(clamp(p.h*.405,u*.105,u*.148),room/1.65));
 const half=clamp(r*.108,2,9),pen=clamp(r*.04,1.4,3.3);
 const radius=t<k.from?morph(r*1.65,r+half,t/k.from)
            :t<=k.mid?morph(r+half,r,(t-k.from)/(k.mid-k.from))
            :morph(r,r-half,(t-k.mid)/(k.to-k.mid));
 const circle=(radius,color,width)=>{
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.arc(x,y,radius,0,tau);g.stroke()
 };
 const bright=live?'#fffeea':'#ffdf9f';
 circle(r,'#050b1eb8',2*half+2);
 circle(r,live?'#ffc95d9c':'#ffbc4944',2*half);
 circle(r,live?'#fff1ac':'#ffdb86c9',pen*.7);
 g.strokeStyle=bright;g.lineWidth=pen;
 g.beginPath();
 for(let i=0;i<4;i++){
  const dx=Math.cos(i*pi/2),dy=Math.sin(i*pi/2);
  g.moveTo(x+dx*(r-half*1.5),y+dy*(r-half*1.5));g.lineTo(x+dx*(r+half*1.5),y+dy*(r+half*1.5))
 }
 g.stroke();
 circle(radius,'#0d192bc9',pen+2);
 g.shadowColor=live?'#ffc349':'#ffc06a';g.shadowBlur=live?10:4;
 circle(radius,bright,live?pen*1.32:pen)
}

// Find a free lane for the attacking unit's gauge, once per warning or layout.
// The active unit's normal label is hidden during the warning.
function gaugeLane(scene,k,shot,half,thick){
 const {field,points,w,h}=scene;
 if(scene.gauge?.qte===k&&scene.gauge.points===points)return scene.gauge;
 const rect=field.getBoundingClientRect(),blocks=[];
 for(const el of field.querySelectorAll('#targets .target:not(.attacking) .label,#trainer,#battleTools,#warning')){
  const r=el.getBoundingClientRect();
  if(r.width&&r.height&&getComputedStyle(el).visibility!=='hidden'){
   blocks.push({left:r.left-rect.left,right:r.right-rect.left,top:r.top-rect.top,bottom:r.bottom-rect.top})
  }
 }
 const p=shot.origin,margin=half+6,pad=thick+4;
 const x=clamp(p.x,margin,w-margin),top=p.y-p.h;
 const y0=clamp(top-1.7*thick,pad,h-pad);
 // Check both sides of each obstacle. Sliding only down can cover a neighbour's HP.
 const lane=blocks.filter(r=>x+margin>r.left&&x-margin<r.right);
 const options=[y0,...lane.flatMap(r=>[r.top-pad,r.bottom+pad])];
 const free=options.filter(y=>y>=pad&&y<=h-pad&&lane.every(r=>y<=r.top-pad||y>=r.bottom+pad));
 const cost=y=>Math.abs(y-y0)+Math.max(0,y-top);
 const y=free.sort((a,b)=>cost(a)-cost(b))[0]??y0;
 scene.gauge={qte:k,points,x,y};
 return scene.gauge
}

function drawBlinkGauge(g,scene,shot,k){
 const half=clamp(shot.unit*.12,29,94),thick=clamp(half*.15,5,12);
 const {x,y}=gaugeLane(scene,k,shot,half,thick);
 const live=shot.live,accent=live?'#83f5ff':'#ff9846';
 const fill=live?1:sat(shot.t/k.from);
 g.translate(x,y);g.lineJoin='round';
 // Opposed tapered bars meet a hollow diamond. The diamond seals on activation.
 for(const side of [-1,1]){
  g.save();g.scale(side,1);
  const a=thick*1.42,z=half;
  g.beginPath();g.moveTo(a-3,-thick*.64);g.lineTo(z,-thick*.64);g.lineTo(z-thick*.72,thick*.64);g.lineTo(a-3,thick*.64);g.closePath();
  g.fillStyle='#071528ea';g.fill();g.strokeStyle=accent;g.lineWidth=1.25;g.stroke();
  g.save();g.clip();g.fillStyle=accent;g.fillRect(morph(z,a-3,fill),-thick*.43,z,thick*.86);g.restore();
  if(live){
   g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(z-thick*.32,-thick*.75);g.lineTo(z+thick*.25,0);g.lineTo(z-thick*.5,thick*.75);g.stroke()
  }
  g.restore()
 }
 g.shadowColor=accent;g.shadowBlur=live?10:4;
 g.rotate(pi/4);g.fillStyle=live?'#f5ffff':'#111c2c';g.strokeStyle=accent;
 g.lineWidth=clamp(thick*.27,1.5,3);
 const d=thick*.74;
 g.fillRect(-d,-d,2*d,2*d);g.strokeRect(-d,-d,2*d,2*d)
}
function drawSignal(g,scene,shot,b){
 if(!shot.signal&&!shot.contact)return;
 const w=scene.w,h=scene.h,u=shot.unit;
 g.save();
 const line=(x,y,X,Y,color,size=1)=>{g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=color;g.lineWidth=size;g.stroke()};
 const flare=(x,y,r,light,mid)=>{
  const bg=g.createRadialGradient(x,y,0,x,y,r);
  bg.addColorStop(0,light);bg.addColorStop(.29,mid);bg.addColorStop(1,'#00000000');g.fillStyle=bg;g.fillRect(x-r,y-r,2*r,2*r)
 };
 function ribbon(x,y,angle,len,half,col,power=1){
  g.save();g.translate(x,y);g.rotate(angle);let grad=g.createLinearGradient(-len,0,len,0);
  grad.addColorStop(0,'#00000000');grad.addColorStop(.35,col);grad.addColorStop(.5,'#fffce4');grad.addColorStop(.65,col);grad.addColorStop(1,'#00000000');
  g.globalAlpha*=power;g.fillStyle=grad;g.beginPath();g.moveTo(-len,0);g.lineTo(-len*.085,-half*.45);g.lineTo(0,-half);g.lineTo(len*.08,-half*.43);g.lineTo(len,0);g.lineTo(len*.08,half*.43);g.lineTo(0,half);g.lineTo(-len*.085,half*.45);g.fill();g.restore()
 }
 if(!shot.hit){
  if(shot.style==='ring')drawTimingRing(g,scene,shot,b.qte);
  else if(shot.style==='blink')drawBlinkGauge(g,scene,shot,b.qte);
  else{
   const p=shot.origin,x=p.x-p.h*(shot.drone?0:.105),y=p.y-p.h*(shot.drone?.48:.672);
   const decay=shot.scale?Math.exp(-(shot.t-b.qte.from)/140):.35;
   const thick=clamp(u/435,.92,2),length=Math.max(94,Math.min(.44*w,.60*u));
   // Limit the glow to the two beams. The underlying enemy retains its own colors.
   g.globalCompositeOperation='lighter';g.shadowColor='#ff8426';g.shadowBlur=9*thick;
   g.globalAlpha=.72+.28*decay;
   ribbon(x,y,0,length,4.9*thick,'#ff932a',.74);
   ribbon(x,y,pi*.5,length*.69,3.5*thick,'#ffa333',.72);
   g.shadowBlur=0;
   ribbon(x,y,0,length*.96,1.65*thick,'#ffcd68');
   ribbon(x,y,pi*.5,length*.62,1.4*thick,'#ffce72');
   flare(x,y,thick*(11+6*decay),'#fffde7','#ffbb4585')
  }
  g.restore();return
 }
 let x=shot.contactX,y=shot.contactY,dt=shot.after;
 const color=shot.dodge?'#47dfff':'#ff9317',bright=shot.dodge?'#81fff9':'#ffe575';
 if(dt>=0){
  let life=sat((dt-75)/455),flash=Math.exp(-dt/83);
  const decay=1-smooth((dt-148)/(shot.dodge?224:339));
  const kick=shot.scale?flash:.09;
  g.globalCompositeOperation='source-over';
  g.globalAlpha=.35*decay;const grad=g.createRadialGradient(x,y,u*.055,x,y,Math.max(w,h)*.6);grad.addColorStop(0,'#170b0a00');grad.addColorStop(1,'#0c0415');g.fillStyle=grad;g.fillRect(0,0,w,h);
  g.globalCompositeOperation='lighter';g.globalAlpha=decay;
  flare(x,y,u*(.23+.194*kick),shot.dodge?'#adfffbef':'#fff9dae8',shot.dodge?'#39bff285':'#ff6825aa');
  const white='#fff6d1';ribbon(x,y,shot.dodge?-.22:.018,u*(.58+.57*kick),u*(.004+.018*kick),color,.96);
  ribbon(x,y,-1.145,u*(.47+.24*kick),u*(.005+.01*kick),shot.dodge?bright:'#ffad3e',.90);
  ribbon(x,y,.79,u*.33,.009*u,white,.78);
  for(let j=0;j<(shot.scale?60:12);j++){
    let theta=2.39996*j+.16*Math.sin(j*97),v=.25+.75*((j*.23467)%1);
    const travel=(.041+.20*(1-Math.exp(-dt/48))+.19*life)*u;
    let end=(travel+u*.155*flash)*v,r0=travel*v*(.22+.53*life+.17*Math.cos(j*123)),sx=Math.cos(theta),sy=Math.sin(theta);
    if(j%3===0){sx*=1.24;sy*=.71}
    let g0=life*life*u*.115;
    g.globalAlpha=decay*(.43+.56*v);
    let ex=x+sx*end,ey=y+sy*end+g0;
    if(j%4!==2)line(x+sx*r0,y+sy*r0+g0,ex,ey,j%3?color:white,Math.max(.8,u*.0035*(j%4===0?1.6:1))*(1-life*.65));
    if(j%2===0){
     let l=(.008+.023*v)*u;
     g.fillStyle=j%4?white:bright;g.beginPath();g.moveTo(ex+sx*l,ey+sy*l);g.lineTo(ex+sy*l*.23,ey-sx*l*.23);g.lineTo(ex-sx*l*.8,ey-sy*l*.8);g.lineTo(ex-sy*l*.16,ey+sx*l*.16);g.fill()
    }
    g.globalAlpha=decay;
    if(j<21&&shot.scale){
     g.globalAlpha=decay*(.14+.17*v);
     line(x+sx*u*.34,y+sy*u*.34,x+sx*w*1.15,y+sy*w*1.15,j%2?bright:'#ffecd9',u*.004*v);g.globalAlpha=decay
    }
  }
  g.save();g.translate(x,y);g.rotate(shot.dodge?-.21:-.34+life*.24);
  function arc(s,angle,offset,width,tint,alpha){
   g.save();g.rotate(angle);g.scale(s,s);g.translate(0,offset);
   g.globalAlpha=decay*alpha;
   let glow=g.createLinearGradient(-u*.47,0,u*.35,0);glow.addColorStop(0,tint+'00');glow.addColorStop(.31,tint+'a8');glow.addColorStop(.64,tint);glow.addColorStop(1,tint+'00');
   g.fillStyle=glow;g.beginPath();g.moveTo(-u*.58,u*.18);
   g.bezierCurveTo(-u*.24,-u*.028,u*.053,u*.06,u*.35,-u*.238);
   g.bezierCurveTo(u*.069,u*.045+width,-u*.174,u*.014+width*.35,-u*.58,u*.18);g.fill();
   g.restore()
  }
  if(shot.dodge){
   for(let i=0;i<4;i++)arc(1.1+life*.16,-.1+i*.047,(.11-.043*i)*u,.025*u,i&1?'#5998ff':'#72eeff',.73)
  }else{
   arc(1.07+life*.28,.95+.15*life,-.01*u,.067*u,'#ff4330',.8);
   arc(1.06+life*.28,.95+.15*life,-.016*u,.013*u,'#fff3af',1);
   arc(.93+life*.26,.855+.16*life,-.024*u,.013*u,'#ff7440',.75);
   arc(1.04+life*.39,-.16,-.012*u,.060*u,'#ff568c',.85);
   arc(1.07+life*.37,-.17,.003*u,.014*u,'#ffffe8',.99);
   arc(.94+life*.38,-.14,.024*u,.025*u,'#ff806a',.75);
   g.globalAlpha=.66*decay;g.shadowColor='#ffb33d';g.shadowBlur=7;
   for(let z=0;z<4;z++){
    let ax=0,ay=0;const travel=(z*1.75+.18+life*.166);
    for(let j=1;j<=7;j++){
     let radius=u*.041*j,drift=Math.sin(z*5+j*2.68)*.107*j*.39;
     let bx=Math.cos(travel+drift)*radius,by=Math.sin(travel+drift)*radius;
     line(ax,ay,bx,by,j%2?'#ffcd80':'#fff5ce',(8-j)*.37);ax=bx;ay=by
    }
   }
  }
  g.restore()
 }
 g.restore()
}
class Scene{
 constructor(game){
  this.game=game;this.mode=2;this.time=0;this.points={};this.hits={};this.pulses=[];
  this.field=document.getElementById('field');this.sc=document.getElementById('stage');this.fc=document.getElementById('fx');
  this.ctx=this.sc.getContext('2d');this.fx=this.fc.getContext('2d');this.models=null;this.w=this.h=0;
  this.faces={};this.sprites={};this.finish={};this.backs={};this.gauge=null;this.focusId='';this.previousPlan=''
  this.stars=Array.from({length:38},(_,i)=>[Math.random(),Math.random(),.22+Math.random(),2*Math.random()+.2]);
  this.motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
 }
 async prepare(){
  const map=window.IMAGES;
  const [party,foe,res,first,second,burst,bg,rear,flex]=await Promise.all(['heroes','enemies','reserves','ref1','ref2','burst','arena','backparty','backflex'].map(k=>load(map?.[k]||'assets/'+k+'.png')));
  this.field.querySelector('#atmos').style.backgroundImage='url("'+bg.src+'")';
  const spr=[...keySheet(party,false),...keySheet(res,true),...keySheet(foe,true)],alt=keySheet(burst,false),backs=[...keySheet(rear,false),...keySheet(flex,false)];
  for(let [key,[i,cx,cy,r]] of Object.entries(spec)){
   let s=spr[i],l=s.width*r,head=cut(s,s.width*cx-l*.5,Math.max(0,s.height*cy-l*.5),l,l,230);
   if(key==='yun')head=cut(first,114,23,213,213,230);
   if(key==='si')head=cut(second,413,48,253,253,230);
   let g=canvas(200,200),c=g.getContext('2d'),grad=c.createLinearGradient(0,0,170,200);
   grad.addColorStop(0,Flow.units[key].color);grad.addColorStop(1,'#182435');c.fillStyle=grad;c.fillRect(0,0,200,200);c.drawImage(head,0,0,200,200);
   this.faces[key]=g.toDataURL('image/webp',.91);this.sprites[key]=s;
   this.finish[key]=i>=3&&i<=5?alt[i-3]:s;if(i<6)this.backs[key]=backs[i]
  }
  this.resize();this.layout();
 }
 setMode(n){
  if(n===3&&!this.models){try{this.models=new MeshStage(document.getElementById('gl'))}catch(e){console.warn('3D',e);return false}}
  this.mode=n;document.getElementById('gl').style.visibility=n===3?'visible':'hidden';this.resize();return true
 }
 resize(){
  let w=this.field.clientWidth,h=this.field.clientHeight,d=Math.min(2,devicePixelRatio||1,2200/Math.max(w,1));
  this.w=w;this.h=h;this.d=d;this.narrow=w/h<1.1;
  for(const c of [this.sc,this.fc]){c.width=round(w*d);c.height=round(h*d);c.getContext('2d').setTransform(d,0,0,d,0,0)}
  this.models?.resize(w,h,d);this.layout()
 }
 // Frame the encounter from behind the acting ally. The same projected anchors
 // drive the art, 3D models, effect endpoints and pointer hit boxes.
 focusPlan(){
  const b=this.game(),act=b.current,source=act?.actor;
  let hero=source?.ally?source:act?.target?.ally?act.target:b.owner?.ally?b.owner:null;
  if(!hero)hero=b.heroes.find(v=>v.id===this.focusId&&alive(v))||b.living(true)[0]||b.heroes[0];
  const live=b.heroes.filter(a=>a!==hero&&alive(a));
  const allyCast=source?.ally&&((act.kind==='skill'&&['si','da','tae'].includes(source.key))||(act.kind==='ult'&&['si','da'].includes(source.key)));
  const mode=allyCast&&live.length?'aid':source&&!source.ally?(act.area?'group':'defend'):'duel';
  const side=live.find(e=>e===b.partner)||live[0];
  const foe=source&&!source.ally?source:b.selected;
  const key=[hero.id,side?.id,mode,foe?.id,b.all.map(v=>alive(v)?'1':'0').join(''),this.mode].join(':');
  return {hero,live,mode,side,foe,key}
 }
 frameScene(force=false){
  const b=this.game();if(!b||!this.w||!this.h)return;
  const plan=this.focusPlan();
  if(!force&&this.previousPlan===plan.key)return;
  this.layout(plan)
 }
 layout(plan){
  const b=this.game();if(!b||!this.w||!this.h)return;
  if(!plan)plan=this.focusPlan();
  const {hero,live,mode,side,foe,key}=plan, {w,h}=this;
  const portrait=w/h<1.09,flat=w/h>=1.87,squeeze=w/h<1.47;
  const focusChanged=this.focusId&&this.focusId!==hero.id;
  this.focusId=hero.id;this.previousPlan=key;
  this.field.dataset.shot=mode;this.field.dataset.aspect=portrait?'portrait':squeeze?'narrow':'wide';
  this.field.dataset.crowd=String(b.foes.length>=4);
  const boarding=mode==='aid',underFire=mode==='defend'||mode==='group';
  const shift=clamp((foe?.slot??0)-(b.foes.length-1)*.5,-1.8,1.8);
  const focusBias=portrait?0:shift*-.007;
  const cam=this.field.querySelector('#atmos');
  const pan=(hero.slot%3-1)*-.75-shift*.75;
  cam.style.transform='translate3d('+pan.toFixed(2)+'%,0,0) scale('+(underFire?1.089:boarding?1.05:1.055)+')';
  if(focusChanged&&this.motion&&!b.paused&&this.field.animate&&mode!=='defend'){
   let shot=document.getElementById('shot');
   this.cameraCut?.cancel();
   this.cameraCut=shot.animate([
    {transform:'scale(1.038) translate(-.5%,.26%)',filter:'brightness(.9)'},
    {transform:'scale(1) translate(0,0)',filter:'brightness(1)'}
   ],{duration:(underFire?148:226)/b.speed,easing:'cubic-bezier(.18,.76,.3,1)'})
  }
  const points={};
  const project=(u,x,y,hh,flags={})=>{
   let width=hh*(this.backs?.[u.key]?.width||100)/(this.backs?.[u.key]?.height||160);
   const scale=w/h;
   // Keep wide sleeves, horns and the parasol clear of the first enemy.
   if(flags.focus&&width>scale*.355&&this.mode===2)hh*=scale*.355/width;
   const p={x:x*w,y:y*h,h:hh*h,u,head:(y-hh)*h,...flags};points[u.id]=p;
  };
  // Close lane. Every hero has a view from behind, not just the first slot.
  const isCrowded=b.foes.length>3;
  const closeSize=portrait?Math.min(.454,w/h*.596):Math.min(hero.key==='si'?.731:.678,w/h*(this.mode===3?.56:.50));
  const nearX=(portrait?.252:squeeze?.268:flat?.299:.284)+focusBias;
  const nearY=portrait?.684:squeeze?.896:.927;
  let hx=nearX+(this.mode===3?.008:0);
  let hy=nearY;
  const frontScale=closeSize*(underFire?.965:1);
  const dx=foe?foe.slot-(b.foes.length-1)*.5:0;
  const mainYaw=clamp(2.39-.126*dx,2.12,2.68);
  project(hero,hx,hy,frontScale,{focus:true,back:true,yaw:mainYaw,alphaScale:1});
  for(const a of b.heroes){
   if(a===hero)continue;
   const k=live.indexOf(a);
   if(k<0){project(a,-.48,.65,.2,{off:true});continue}
   if(boarding){
    const xx=[[.66],[.55,.788],[.469,.675,.876]][live.length-1][k];
    let near=a===b.current?.target;
    project(a,xx,(portrait?.474:.598)+.022*k,portrait?.203:near?.37:.317,{support:true,yaw:-.75});
   }else if(mode==='group'){
    const t=live.length-1-k;
    const set=live.length===1?[[.071,.696,.451]]:live.length===2?[[.062,.69,.425],[.432,.585,.328]]:[[.046,.69,.419],[.189,.545,.316],[.414,.6,.351]];
    const [x,y,z]=set[t];
    project(a,x,portrait?.41+(y-.55)*.7:y,portrait?z*.58:z,{back:true,yaw:2.22,flank:true,alphaScale:.93});
   }else if(a===side&&!portrait){
    project(a,squeeze?.019:flat?.05:.045,.699,Math.min(.479,w/h*.299),{back:true,yaw:2.03,flank:true,alphaScale:.94});
   }else project(a,-.5,.68,.28,{off:true,back:true});
  }
  // The far line sits in a shallow arc, with depth staggered for four or five targets.
  const formation=[
    [],
    [[.640,.555]],
    [[.521,.548],[.709,.574]],
    [[.513,.563],[.679,.519],[.837,.584]],
    [[.473,.543],[.604,.616],[.744,.501],[.885,.606]],
    [[.448,.526],[.558,.637],[.677,.506],[.799,.647],[.911,.532]]
  ][b.foes.length];
  for(const u of b.foes){
    let [x,y]=formation[u.slot],boss=u.key==='boss',drone=u.key==='eye',acting=underFire&&foe===u;
    x+=focusBias*(isCrowded?.55:1);
    let size=(boss?.33:drone?.175:.231);
    if(b.foes.length===1)size*=boss?1.17:1.26;
    if(isCrowded)size*=boss?.886:.882;
    if(acting){size*=1.105;y+=.026}
    if(squeeze&&!portrait){x+=.016;size*=.94}
    if(portrait){
     if(b.foes.length===5){[x,y]=[[.489,.344],[.536,.523],[.677,.375],[.814,.543],[.905,.356]][u.slot]}
     else if(b.foes.length===4){[x,y]=[[.486,.365],[.57,.527],[.751,.378],[.896,.501]][u.slot]}
     else{y=.432+(y-.55)*.70;x+=.021}
     size*=Math.min(.80,w/h*.87);
    }
    if(this.mode===3)size*=boss?1.035:1.03;
    let levitate=drone?.33*size:0;
    project(u,x,y-levitate,size,{ground:y*h,off:boarding,yaw:clamp(-.27-(x-.44)*1.05,-.84,-.26),far:true,acting})
  }
  this.points=points
 }


 signal(e){
  let now=this.time,pt=this.points[e.a?.id];
  if(e.type==='hit'||e.type==='break'||e.type==='buff'||e.type==='rage'||e.type==='fall'){
   if(pt){if(e.type==='hit')this.hits[e.a.id]=now;
    let color=e.type==='perfect'?'#66ffff':e.type==='buff'?'#99eeff':e.type==='break'?'#ffd580':e.type==='rage'?'#ff6937':e.h?.color||'#ffcf88';
    this.pulses.push({id:e.a.id,start:now,color,type:e.type,seed:Math.random()*99})
   }
  }

 }
 reset(){this.focusId='';this.hits={};this.pulses=[];this.gauge=null;this.layout()}
 draw(ms){
  const b=this.game();if(!b||!this.sprites.yun)return;
  if(this.w!==this.field.clientWidth||this.h!==this.field.clientHeight)this.resize();
  this.frameScene();let factor=['qte','clash'].includes(b.phase)?1:b.speed;if(b.phase==='clash')factor*=b.time<230?.06:b.time<470?.34:.72;
  if(!b.paused&&!b.done)this.time+=ms*factor;
  const {w,h,ctx:g,fx:f}=this,tm=this.time;
  g.clearRect(0,0,w,h);f.clearRect(0,0,w,h);
  const shot=defenseShot(this,b),holder=this.field.querySelector('#shot');
  if(shot?.hit){
   let k=shot.kick,el=shot.after;
   const flyX=k*Math.sin(el*.21),flyY=k*Math.sin(el*.132)*.55;
   holder.style.transformOrigin=shot.contactX+'px '+shot.contactY+'px';
   holder.style.transform='translate3d('+flyX+'px,'+flyY+'px,0) scale('+shot.zoom+')'
  }else if(holder.style.transform){holder.style.transform='';holder.style.transformOrigin=''}
  let all=Object.values(this.points).map(p=>shot?shot.place(p):p).sort((l,r)=>l.y-r.y),poses=[];
  const a=b.current,progress=clamp(b.time/Math.max(1,b.duration),0,1);
  for(let p of all){
   if(p.off)continue;let u=p.u,hit=tm-(this.hits[u.id]??-5500);
   if(!alive(u)&&hit>500)continue;
   const front=u.ally?1:-1,isActor=a?.actor===u,cast=isActor&&b.phase==='cast',inHit=hit<290;
   let effort=cast?Math.sin(Math.min(1,progress)*pi*.68):isActor&&b.phase==='resolve'?Math.cos(progress*pi/2)*.84:0;
   let foeStrike=isActor&&!u.ally&&['danger','qte'].includes(b.phase);
   if(foeStrike)effort=progress>.81?(progress-.81)*4:-.17*Math.sin(progress*6);
   if(shot&&isActor)effort=(p.drive||0)*.94-(p.wind||0)*.48;
   if(shot?.hit&&u===b.qte.guard)effort=shot.rapid*(shot.dodge?-.55:.63);
   if(a?.deflected)effort=0;
   let travel=this.motion?(effort*(p.focus?.077:u.key==='blade'?.39:.12)-(inHit?.041*Math.sin(pi*hit/290):0)):0;
   if(shot)travel*=.1;let x=p.x+front*p.h*travel;
   let bob=this.motion?Math.sin(tm*.003+u.slot*1.27+(u.ally?1:5)):0;
   let y=p.y+(u.key==='eye'?bob*p.h*.05:0)-front*p.h*travel*(p.focus?.68:.46);
   let view={...p,x,y,effort,bob,hit,front,isActor,alpha:(p.alphaScale||1)*(alive(u)?1:clamp(1-hit/470,0,1)),tm};
   if(shot&&isActor)shot.origin=view;
   if(!alive(u)){view.y+=p.h*.12*(1-view.alpha)}
   let active=b.owner===u||isActor;
   g.save();g.globalAlpha=view.alpha;
   g.translate(x,(p.ground||p.y)+(u.key==='eye'?0:y-p.y));g.scale(1,p.focus?.13:p.far?.205:.16);
   let rad=p.h*(u.ally?.398:.471),bg=g.createRadialGradient(0,0,0,0,0,rad);
   bg.addColorStop(0,'#020511e6');bg.addColorStop(1,'#08112200');
   g.fillStyle=bg;g.beginPath();g.arc(0,0,rad,0,tau);g.fill();
   if(!u.ally&&u===b.selected){
    g.strokeStyle=u.ally?'#8cfafa':'#ffcc82';g.shadowColor=g.strokeStyle;g.shadowBlur=8;g.lineWidth=1.55;g.beginPath();g.arc(0,0,rad*.8,0,tau);g.stroke();
    g.setLineDash([rad*.28,rad*.18]);g.lineWidth=1;g.beginPath();g.arc(0,0,rad*.98,0,tau);g.stroke()
   }
   g.restore();poses.push(view);
   if(this.mode===2){
    g.save();g.globalAlpha=view.alpha;
    const img=p.back&&this.backs[u.key]?this.backs[u.key]:this.sprites[u.key],ih=p.h*(1+bob*.004),iw=img.width*ih/img.height;
    g.translate(x,view.y);g.rotate(front*effort*.052+(p.tilt||0));
    if(p.flank)g.filter='brightness(.84) saturate(.86)';
    if(inHit&&hit<130)g.filter='brightness(1.7)';
    g.drawImage(img,-iw*.5,-ih,iw,ih);
    if(inHit&&hit<130)g.filter='none';
    g.restore()
   }
   if(u.phase2&&alive(u)){
    f.save();f.globalCompositeOperation='lighter';f.strokeStyle='#ff7741';f.shadowBlur=11;f.shadowColor='#ff6323';f.lineWidth=1.6;
    f.translate(x,y);f.scale(1,.19);f.rotate(tm*.0016);f.setLineDash([p.h*.03,p.h*.07]);f.beginPath();f.arc(0,0,p.h*.42,0,tau);f.stroke();f.restore()
   }
   if(u.shield>0&&alive(u)){
    f.save();f.strokeStyle='#85d9ff';f.shadowColor='#58aafe';f.shadowBlur=6;f.lineWidth=1.35;
    f.globalAlpha=.66;f.beginPath();f.ellipse(x,y-p.h*.49,p.h*.34,p.h*.51,0,-1.16,1.05);f.stroke();
    f.restore()
   }
  }
  if(this.mode===3)this.models.draw(poses,b,this.motion);
  this.extra(f,b,progress);if(shot)drawSignal(f,this,shot,b);
 }
 extra(f,b,prog){
  let {time:t,w,h,points:ps}=this,q=b.current;
  f.save();
  if(this.motion)for(let [dx,dy,z,s] of this.stars){let x=((dx+t*.000012*z)%1)*w,y=((dy+1-((t*.00005*z)%1))%1)*h;
   f.fillStyle='#ffb361';f.globalAlpha=.3+.31*Math.sin(8*dx+t*.002);f.fillRect(x,y,s*1.5,s)}
  f.globalAlpha=1;
  if(q&&ps[q.target?.id]&&['danger','cast'].includes(b.phase)){
   let o=ps[q.actor.id],r=ps[q.target.id],x=o.x+o.h*.22*(q.actor.ally?1:-1),y=o.y-o.h*(o.focus?.756:.65),dx=r.x,dy=r.y-r.h*.48,def=!q.actor.ally;
   if(b.phase==='cast'&&q.kind==='ult'){
    const a=this.finish[q.actor.key];let opacity=clamp(Math.min(prog/.14,(1-prog)/.22),0,1);
    f.save();f.globalAlpha=opacity;let grad=f.createLinearGradient(0,0,w*.77,0);grad.addColorStop(0,'#050921e8');grad.addColorStop(.55,q.actor.color+'87');grad.addColorStop(1,'#0b172000');
    f.beginPath();f.moveTo(0,h*.265);f.lineTo(.84*w,h*.14);f.lineTo(.72*w,h*.64);f.lineTo(0,h*.765);f.closePath();f.clip();f.fillStyle=grad;f.fillRect(0,0,w,h);
    let hh=Math.min(h*1.74,w*1.25);f.drawImage(a,w*(.04+prog*.055),h*.31-hh*(q.actor.key==='si'?.22:.115),hh*a.width/a.height,hh);
    f.strokeStyle='#fff6';f.lineWidth=3;f.beginPath();f.moveTo(0,h*.27);f.lineTo(.84*w,h*.14);f.stroke();f.restore()
   }
   if(def){
    f.save();let heavy=b.phase==='qte';let tint=heavy?'#94f8ff':'#ff6545';f.strokeStyle=tint;f.shadowBlur=10;f.shadowColor=tint;f.lineWidth=1+prog*1.5;f.setLineDash(heavy?[3,7]:[12,7]);f.lineDashOffset=-t*.04;
    for(let hit of (q.area?b.living(true):[q.target])){
     let d=ps[hit.id];if(!d||d.off)continue;f.beginPath();f.moveTo(x,y);f.lineTo(d.x,d.y-d.h*.53);f.stroke()
    }f.restore()
   }
   spellfx(f,this,b,q,prog); if(prog>.58&&!def&&q.kind!=='skill'&&q.actor!==q.target&&q.actor.key!=='yun'){
    const pct=clamp((prog-.52)/.48,0,1),ax=x+(dx-x)*pct,ay=y+(dy-y)*pct;
    f.save();f.shadowBlur=17;f.shadowColor=def?'#ff561e':q.actor.color;f.globalCompositeOperation='lighter';f.strokeStyle=f.shadowColor;f.lineWidth=3;
    f.beginPath();f.moveTo(ax,ay);f.lineTo(ax-(dx-x)*pct*.32,ay-(dy-y)*pct*.32);f.stroke();
    f.fillStyle='#efffff';f.beginPath();f.arc(ax,ay,5.6,0,tau);f.fill();f.restore()
   }
  }
  this.pulses=this.pulses.filter(a=>t-a.start<660);
  for(const a of this.pulses){
   let p=ps[a.id];if(!p||p.off)continue;
   let f1=(t-a.start)/660,s=Math.min(1,f1*2.1),r=p.h*.6;
   f.save();f.translate(p.x,p.y-p.h*.48);f.globalCompositeOperation='lighter';f.globalAlpha=(1-f1)*.97;f.strokeStyle=a.color;f.shadowBlur=9;f.shadowColor=a.color;
   f.lineWidth=1+(1-s)*5;f.beginPath();f.arc(0,0,r*(.24+f1*.68),0,tau);f.stroke();
   if(a.type==='perfect'||a.type==='break'){f.rotate(pi*.25+f1);f.strokeRect(-s*r*.72,-s*r*.72,1.44*r*s,1.44*r*s)}
   if(this.motion)for(let j=0;j<14;j++){f.rotate(1.17);f.lineWidth=j%3+1;let ln=r*(.45+Math.sin(j+a.seed)*.35)*Math.sqrt(f1);f.beginPath();f.moveTo(ln,0);f.lineTo(ln+(.04+.23*(1-s))*r,0);f.stroke()}
   f.restore()
  }
  f.restore()
 }
}
const round=Math.round;
window.BattleScene=Scene
})();
