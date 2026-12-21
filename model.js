/* Original articulated, flat-shaded 3D models. All geometry is generated locally. */
'use strict';
(()=>{
const PI=Math.PI,TAU=PI*2,{sin,cos}=Math;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,f)=>a.map(x=>x*f),mix=(a,b,k)=>add(mul(a,1-k),mul(b,k));
const unit=a=>mul(a,1/(Math.hypot(...a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const ink='#161a29',coal='#292c41',gold='#eec383',snow='#e6f1ff',slate='#596a88',skin='#ffe4cc',blush='#efb5a0',aqua='#85e1ff',azure='#4e70bc',moon='#959fe7',amber='#ffac37',obs='#252338',iron='#514953',pearl='#d7cbb0',ruby='#ad253d',turq='#4cc5c0';
const palette={};
const col=t=>palette[t]||(palette[t]=[1,3,5].map(i=>parseInt(t.slice(i,i+2),16)/255));
let V=[],bone=0,glow=0;
function tri(a,b,c,t){
 const n=unit(cross(sub(b,a),sub(c,a))),rgb=col(t);
 for(let p of [a,b,c])V.push(p[0],p[1],p[2],...n,...rgb,bone,glow)
}
function quad(a,b,c,d,t){tri(a,b,c,t);tri(a,c,d,t)}
const tc=(arr,i)=>Array.isArray(arr)?arr[i%arr.length]:arr;
function band(rows,t,n=10,phase=0){
 let last;
 for(let k=0;k<rows.length;k++){
  let [x,y,z,w,d]=rows[k],line=[];
  for(let i=0;i<n;i++){let r=TAU*(i/n)+phase;line.push([x+cos(r)*w,y,z+sin(r)*(d??w)])}
  if(last)for(let i=0;i<n;i++){let j=(i+1)%n;quad(last[i],last[j],line[j],line[i],tc(t,i))}
  if(!last||k===rows.length-1)for(let i=0;i<n;i++)tri([x,y,z],line[i],line[(i+1)%n],tc(t,i));
  last=line
 }
}
function ball(p,s,t,n=9,rings=6){
 let a=[];if(!Array.isArray(s))s=[s,s,s];
 for(let i=0;i<=rings;i++){let phi=PI*(i/rings-.5),c=cos(phi);a.push([p[0],p[1]+sin(phi)*s[1],p[2],c*s[0],c*s[2]])}
 band(a,t,n)
}
function axes(a,b){let d=unit(sub(b,a));let v=unit(cross(d,Math.abs(d[2])<.88?[0,0,1]:[0,1,0]));return [v,cross(d,v)]}
function tube(a,b,r,s,t,n=7,squash=1,phase=0){
 let [u,v]=axes(a,b);
 let pts=[a,b].map((p,k)=>Array.from({length:n},(_,i)=>{let ang=TAU*i/n+phase;return add(p,mul(add(mul(u,cos(ang)),mul(v,sin(ang)*squash)),k?s:r))}));
 for(let i=0;i<n;i++){let j=(i+1)%n;
  quad(pts[0][i],pts[1][i],pts[1][j],pts[0][j],tc(t,i));
  if(r)tri(a,pts[0][j],pts[0][i],tc(t,i));if(s)tri(b,pts[1][i],pts[1][j],tc(t,i))
 }
}
function rope(way,r,t,n=5){for(let i=1;i<way.length;i++)tube(way[i-1],way[i],Array.isArray(r)?r[i-1]:r,Array.isArray(r)?r[i]:r,t,n)}
function hoop(p,axis,r,w,t,n=16){
 let [x,y]=axes(p,add(p,axis)),arr=[];
 for(let i=0;i<=n;i++){let a=i*TAU/n;arr.push(add(p,add(mul(x,r*sin(a)),mul(y,r*cos(a)))))}
 rope(arr,w,t,4)
}
function diamond(a,b,r,t,ratio=.43,flat=.55){
 let m=mix(a,b,ratio);tube(a,m,.001,r,t,5,flat);tube(m,b,r,0,t,5,flat)
}
function lit(fn,power=1){let old=glow;glow=power;fn();glow=old}
function joint(j,fn){let prev=bone;bone=j;fn();bone=prev}
function stripe(a,b,k,r,t,l=.07){tube(mix(a,b,k),mix(a,b,k+l),r,r,t,8)}
const style={
 yun:['#353962','#222538','#96b5ee',snow,'#659fff'],
 si:['#1c203e','#252544','#454c8b','#cbcbee',ruby],
 tae:['#232338','#303547','#7c8598','#ece7de','#ff851c'],
 lee:['#211933','#242238','#57427a','#9472bd','#ccaaff'],
 da:['#efb658','#264555','#62c4bf','#f3f8ff','#85ffe6'],
 ryu:['#9d2a34','#292635','#9a2635','#572039','#ff9e52']
};
function head(k){
 const [hair,cloth,light,pale,acc]=style[k];let fem=['yun','lee','da'].includes(k),male=!fem;
 let side=male?.183:.192,h=1.774;
 // Faceted skull, jaw, ears, eye whites, irises and lashes.
 tube([0,1.43,.04],[0,1.64,.055],.074,.071,skin,9);
 band([[0,h-.20,.12,.036,.052],[0,h-.162,.089,.112,.118],[0,h-.063,.066,side*.9,.159],[0,h+.035,.058,side,.168],[0,h+.153,.041,side*.82,.135],[0,h+.204,.05,.08,.09]],skin,14);
 for(let s of [-1,1]){
  ball([s*.166,h-.062,.026],[.034,.052,.027],skin,7);
  ball([s*.074,h-.052,.214],[.047,.027,.012],snow,8,4);
  ball([s*.073,h-.05,.222],[.019,.024,.009],k==='yun'?azure:cloth,7,4);
  ball([s*.074,h-.043,.229],.0075,snow,6,4);
  tube([s*.028,h-.033,.223],[s*.130,h-.016,.196],.005,.01,hair,5);
  tube([s*.038,h+.005,.223],[s*.118,h+.017,.192],.006,.009,hair,5);
  if(k!=='tae')rope([[s*.174,h-.081,.054],[s*.182,h-.145,.057],[s*.18,h-.20,.059]],[.008,.014,.001],gold)
 }
 tri([-.016,h-.096,.209],[0,h-.071,.232],[.012,h-.106,.211],blush);tube([-.029,h-.138,.206],[.028,h-.139,.206],.003,.003,'#a05b60',4);
 // Crown and individual locks
 ball([0,h+.069,.019],[side*1.11,.183,.204],hair,13,8);
 ball([0,h-.019,-.068],[side*1.13,.19,.148],hair,12);
 for(let j=0;j<15;j++){
  let a=j*TAU/15;let isFace=sin(a)>.33;
  let top=[cos(a)*.122,h+.196,.02+sin(a)*.118],
  mid=[cos(a)*side*1.09,h+.084+cos(j)*.022,.05+sin(a)*.197],
  tip=[cos(a)*side*.91+(k==='ryu'?.058:.028),h+(isFace?-.028+.052*cos(j*4):-.172+.038*sin(j)),.04+sin(a)*(isFace?.199:.17)];
  let tint=j%5===1?({yun:'#494f83',si:'#2f3055',lee:'#362647',tae:'#414057',ryu:'#c4483e',da:'#ffe096'})[k]:hair;
  if(isFace&&tip[1]<h-.032)tip[1]+= .065;
  if((k==='tae'||k==='ryu')&&!isFace){tip[2]-=.106;tip[1]+=.14}
  tube(top,mid,.042,.074,tint,5,.68);tube(mid,tip,.074,.001,tint,5,.7)
 }
 if(k==='yun'||k==='da'||k==='lee'||k==='si'){
  for(let s of [-1,1])rope([[s*.175,h+.095,.10],[s*.169,h-.09,.112],[s*.185,h-.20,.09],[s*.13,h-.3,.146]],[.047,.034,.029,.001],hair,6);
  joint(3,()=>{
   const tail=k==='si'||k==='lee',start=[0,h+.127,-.134];
   ball(start,[.136,.107,.13],hair,9,5);tube([0,h+.14,-.152],[0,h+.165,-.192],.108,.11,gold,10);
   for(let j=-3;j<=3;j++){
    let s=j/3,z=tail?.29:.36;
    const path=[start,[.07*s,h+.17-.027*Math.abs(j),-.237],[s*.149,h+.014,-z],[s*.218,h-.336,-z-.105],[s*.181+.078,h-.62,-z-.23],[s*.22+.063+sin(j)*.035,h-.90-.17*cos(j),-z-.37]];
    rope(path,[.045,.06,.075,.073,.048,0],j%3===0?hair:k==='da'?'#ffc962':k==='lee'?'#392642':k==='si'?'#303253':'#4d5483',6)
   }
   if(k==='si'){
    for(let s of [-1,1]){diamond([s*.022,h+.117,-.208],[s*.258,h+.19,-.27],.105,ruby,.54);
     rope([[s*.036,h+.129,-.24],[s*.245,h+.045,-.42],[s*.205,h-.048,-.628],[s*.31,h+.031,-.92]],[.025,.034,.027,.001],ruby,4)}
   }
  })
 }
 if(k==='yun')for(let s of [-1,1]){
  rope([[s*.115,1.902,.066],[s*.217,1.979,.074],[s*.234,2.06,.064],[s*.177,2.158,.051]],[.059,.052,.033,0],['#639adf',aqua,'#9bcfff',snow,'#689ffa'],6);
  lit(()=>ball([s*.158,1.949,.077],.02,aqua))
 }
}
function coat(k,bulk){
 let [hair,main,m1,m2,acc]=style[k];
 const long=k!=='yun'&&k!=='tae';
 let width=.193*bulk;
 band([[0,.878,0,width,.127],[0,1.025,.008,.16*bulk,.115],[0,1.187,.023,.147*bulk,.112],[0,1.367,.046,.207*bulk,.14],[0,1.455,.042,.214*bulk,.127],[0,1.497,.035,.113,.081]],main,10);
 // Layered jacket lapels, panelled skirt and belt
 for(let s of [-1,1]){
  let c1=k==='yun'?main:m2;
  quad([s*.065,1.49,.088],[s*.206*bulk,1.432,.108],[s*.13*bulk,1.26,.158],[0,1.09,.15],c1);
  tube([s*.083,1.48,.14],[-s*.002,1.13,.157],.012,.021,k==='tae'?acc:gold,5);
  if(long)quad([s*.188*bulk,1.494,.041],[s*.207*bulk,1.458,-.079],[s*.146*bulk,1.047,-.091],[s*.154*bulk,1.1,.066],m1)
 }
 band([[0,.964,0,.202*bulk,.145],[0,1.056,.012,.181*bulk,.128]],ink,10);
 band([[0,1.029,.006,.188*bulk,.139],[0,1.046,.006,.188*bulk,.139]],gold,12);
 ball([0,1.013,.145],[.049,.041,.017],gold,6,4);
 if(k==='yun'){
  band([[0,.776,0,.28,.223],[0,.828,0,.269,.212],[0,.991,.01,.195,.144]],[main,main,'#424268',main],16);
  tube([0,.778,0],[0,.797,0],.272,.276,moon,16,.82)
 }
 joint(4,()=>{
  let panels=k==='tae'?6:12;
  for(let i=0;i<panels;i++){
   let angle=(i/(panels-1)-.5)*3.98;
   let bottom=(long?.33:.5)+.067*cos(i*4)+.051*Math.abs(angle);
   if(k==='tae')bottom+=.16;
   const pt=(a,y,r,z)=>[sin(a)*r,y,z-cos(a)*r*.84];
   let l=angle-2.2/panels,r=angle+2.2/panels;
   const L=[pt(l,.98,.192,-.02),pt(l,.741,.26,-.065),pt(l,bottom,.342,-.234)],R=[pt(r,.98,.192,-.02),pt(r,.741,.26,-.065),pt(r,bottom+.02,.342,-.234)];
   let c=(i%4===0?m2:k==='yun'?azure:m1);
   quad(L[0],R[0],R[1],L[1],c);quad(L[1],R[1],R[2],L[2],c);
   tube(L[2],R[2],.009,.008,k==='yun'?snow:gold,4);
   if(i%3===0)rope(L,.008,k==='yun'?snow:gold,4)
  }
  if(k==='yun')for(let s of [-1,1]){
   let points=[[s*.16,1,-.034],[s*.31,.789,-.209],[s*.378,.585,-.339],[s*.40,.43,-.405]];
   rope(points,[.06,.075,.054,.005],snow);ball(points[3],.023,gold,6);diamond(points[3],add(points[3],[0,-.12,-.04]),.021,azure)
  }
 });
 for(let i=0;i<3;i++)ball([.027,1.34-i*.072,.188-i*.009],.012,gold,6,3);
 if(k==='tae'){
  band([[0,1.155,.031,.213,.133],[0,1.337,.048,.297,.19],[0,1.467,.052,.265,.157]],[slate,iron,coal],8);
  for(let s of [-1,1])tube([s*.204,1.463,.163],[0,1.25,.207],.025,.033,acc,5)
 }
 if(k==='yun'){
  ball([-.172,.87,.14],.066,azure,12);hoop([-.172,.87,.154],[0,0,1],.067,.006,gold);
  ball([-.19,.891,.196],.024,aqua,9);
  for(let s of [-1,1]){
   rope([[s*.171,1.386,-.061],[s*.108,1.204,-.061],[0,1.074,-.111]],.006,moon,5);
   rope([[s*.151,1.38,.144],[s*.070,1.26,.169],[0,1.221,.179]],.006,gold,4)
  }
  ball([0,1.223,.181],.02,aqua,6);
  diamond([0,.954,-.163],[0,1.065,-.164],.045,gold,.44,.76)
 }
 if(k==='si'||k==='yun')for(let s of [-1,1]){rope([[s*.16,1,.068],[s*.216,.92,.09],[s*.229,.81,.146]],.009,gold);diamond([s*.23,.819,.145],[s*.253,.681,.177],.026,acc)}
}
function legs(k){
 const [hair,main,m1,m2,acc]=style[k],wide=k==='tae'?1.25:1;
 for(let s of [-1,1]){
  const hip=[.126*s,.921,0],knee=[s*.183,.522,.11+.161*s],foot=[s*.231*wide,.104,s*.26-.053];
  let bare=k==='yun',th=bare?skin:k==='da'?snow:ink;
  tube(hip,knee,.111*wide,.077*wide,th,9);
  ball(knee,.078*wide,th);tube(knee,foot,.074*wide,.052*wide,th,8);
  if(bare)stripe(hip,knee,.46,.105,coal,.09);else{tube(mix(hip,knee,.25),knee,.12*wide,.084*wide,main,8);ball(add(knee,[0,.006,.056]),[.076,.091,.055],k==='tae'?m2:m1,6,4)}
  tube(mix(knee,foot,.58),foot,.087*wide,.069*wide,bare?moon:coal,8);
  stripe(knee,foot,.6,.09*wide,k==='tae'?acc:ink,.10);
  let x=foot[0],z=foot[2];band([[x,.013,z+.052,.097*wide,.168],[x,.054,z+.053,.103*wide,.171],[x,.099,z+.048,.09*wide,.166],[x,.172,z,.081*wide,.086]],bare?snow:k==='da'?m2:main,10);
  band([[x,0,z+.053,.103*wide,.175],[x,.036,z+.053,.107*wide,.177]],ink,10);
  for(let i=0;i<3;i++)tube([x-.045,.119+.019*i,z+.155-.024*i],[x+.045,.119+.019*i,z+.155-.024*i],.007,.007,bare?azure:m2,4)
 }
}
function parasol(hand){
 const top=[.127,2.24,-.357],bottom=add(hand,mul(sub(hand,top),.3)),aim=unit(sub(top,hand));
 const [x,y]=axes(hand,top);
 tube(bottom,top,.016,.013,ink,8);tube(bottom,hand,.029,.021,gold,8);
 tube(top,add(top,mul(aim,.094)),.023,.012,gold,7);
 const edge=(u,r,drop)=>add(add(top,mul(aim,-drop)),add(mul(x,r*cos(u)),mul(y,r*sin(u))));
 const n=22;
 for(let i=0;i<n;i++){
  const a=i*TAU/n,b=(i+1)*TAU/n;
  let m=edge(a,.385,.066),p=edge(a,.65,.201),q=edge(b,.65,.201);
  tri(top,m,edge(b,.385,.066),i%2?'#293362':'#343963');
  quad(m,p,q,edge(b,.385,.066),i%2?'#262d54':'#383c70');
  tube(top,p,.005,.007,gold,4);
  tube(p,q,.008,.008,ink,5);
  if(i%3===0){let f=edge(a,.566,.145);ball(f,.023,moon,6,3);let d=add(p,[0,-.135,0]);tube(p,d,.005,.009,ruby,5);ball(d,.019,gold,6,4)}
 }
}
function shield(hand){
 let p=add(hand,[.024,-.045,.147]);
 const face=[[-.295,.365],[-.122,.57],[.127,.57],[.295,.366],[.268,-.392],[.079,-.61],[-.129,-.61],[-.272,-.392]];
 const pt=(i,scale,z)=>add(p,[face[i][0]*scale,face[i][1]*scale,z]);
 for(let i=0;i<8;i++){
  let j=(i+1)%8;quad(pt(i,1,0),pt(j,1,0),pt(j,1,-.13),pt(i,1,-.13),coal);
  quad(pt(i,1,0),pt(j,1,0),pt(j,.865,.042),pt(i,.865,.042),i%2?slate:gold);
  tri(pt(i,.865,.042),pt(j,.865,.042),add(p,[0,0,.113]),i%3===0?'#abbdd2':snow);
  if(i%2)tube(pt(i,.89,.057),pt(j,.89,.057),.02,.02,amber,5);
 }
 const center=add(p,[0,0,.136]);
 ball(center,[.119,.159,.051],coal,8);hoop(add(center,[0,0,.02]),[0,0,1],.115,.017,gold);
 lit(()=>diamond(add(center,[0,-.106,.055]),add(center,[0,.111,.055]),.052,amber,.5,.6))
}
function arms(k){
 const [hair,main,m1,m2,acc]=style[k],big=k==='tae';
 for(let s of [-1,1])joint(s<0?1:2,()=>{
  let forward=s===-1;
  const shoulder=[s*(big?.288:.217),1.419,.043];
  let elbow=[s*.323,1.141,forward?.126:-.103],hand=[s*.34,forward?1.24:.918,forward?.391:.006];
  if(k==='ryu'&&forward){elbow=[s*.277,1.308,.326];hand=[s*.25,1.358,.62]}
  if(k==='si'&&!forward){elbow=[s*.32,1.148,.122];hand=[s*.293,1.35,.352]}
  if(k==='yun'&&forward){elbow=[s*.242,1.255,.31];hand=[s*.264,1.315,.57]}
  if(k==='tae'&&forward)hand=[-.235,1.081,.352];
  let cloth=k==='yun'||k==='si';
  tube(shoulder,elbow,big?.117:.075,.068,k==='yun'?skin:main,8);
  if(k==='yun')stripe(shoulder,elbow,.45,.079,main,.12);
  ball(shoulder,big?[.15,.15,.16]:[.082,.083,.09],big?m2:k==='yun'?skin:m1,8,5);
  if(big)stripe(shoulder,elbow,.31,.139,acc,.1);
  ball(elbow,.077,main,8);
  tube(elbow,hand,big?.103:.086,.055,main,9);
  if(cloth){
   let end=add(mix(elbow,hand,.48),[s*.009,-.29,-.048]);
   tube(mix(shoulder,elbow,.59),elbow,.102,.127,[m2,m1,m2],8);
   tube(elbow,end,.143,.17,[m1,m2,m1,main],9,.68);
   stripe(elbow,end,.95,.161,gold,.035);
   diamond(end,add(end,[s*.015,-.153,-.045]),.043,acc)
  }else tube(elbow,mix(elbow,hand,.86),big?.115:.091,big?.092:.074,big?m1:m2,7);
  stripe(elbow,hand,.79,.079,k==='ryu'?ink:gold,.064);
  ball(hand,[.053,.076,.067],ink,7);for(let i=0;i<3;i++)tube(add(hand,[-.044+i*.025,.01,.028]),add(hand,[-.047+i*.026,.034,.073]),.014,.014,skin,5);
  if(k==='si'&&!forward)parasol(hand);
  if(k==='tae'&&forward)shield(hand);
  if(k==='yun'&&forward){
   let orb=add(hand,[0,.164,.027]);
   lit(()=>{ball(orb,.098,'#548eff',12,8);ball(add(orb,[-.039,.056,.028]),.036,'#e8ffff',7);hoop(orb,[1,.3,.08],.133,.008,aqua,18);hoop(orb,[.14,1,.63],.139,.006,'#baf5ff',20)})
  }
  if(k==='da'&&forward){
   let drone=add(hand,[0,.182,.035]);ball(drone,.117,slate,8);hoop(drone,[1,0,0],.139,.018,snow);
   lit(()=>{tube(add(drone,[-.113,-.063,0]),add(drone,[-.113,.063,0]),.021,.021,turq);tube(add(drone,[-.113,0,-.062]),add(drone,[-.113,0,.062]),.021,.021,turq)})
  }
  if(k==='lee'&&forward){
   for(let i=0;i<=9;i++){let a=i*.255-.45,dir=[0,.338*cos(a),.338*sin(a)];let end=add(hand,dir);tube(hand,end,.014,.006,gold,4);if(i<9)tri(hand,end,add(hand,[0,.338*cos(a+.255),.338*sin(a+.255)]),i%2?'#bea4ff':'#643a86')}
  }
  if(k==='ryu'){let dir=forward?[0,0,1]:[.07,-.96,.17];let barrel=add(hand,mul(dir,.272));tube(hand,barrel,.067,.057,snow,4,.72,.79);tube(barrel,add(barrel,mul(dir,.045)),.044,.04,ink,7)}
 })
}
function monster(k){
 if(k==='eye'){
  let center=[0,.89,0];
  diamond([0,.226,0],[0,1.59,0],.344,[obs,iron,coal,ink],.5,.96);
  for(let s of [1,-1])for(let a of [-1,1]){
   let p=[s*.488,.89+a*.283,0],tip=[s*.21,.89+a*.897,-.036];
   diamond([s*.659,.89+a*.067,-.03],tip,.162,[pearl,slate,pearl,iron,pearl],.37,.97);
   tube(p,[s*.23,.89+a*.173,-.014],.119,.147,iron,8);
   lit(()=>hoop([s*.346,.89+a*.21,0],[1,.26,0],.171,.022,amber,10));
   ball([s*.53,.89+a*.331,.107],.116,obs,9);
   lit(()=>ball([s*.527,.89+a*.327,.164],.079,amber))
  }
  for(let j=0;j<2;j++){hoop([0,.898,.314],[0,0,1],.204+j*.036,.029,j?obs:gold,14)}
  lit(()=>{ball([0,.89,.33],.154,amber,12);ball([0,.90,.441],.064,'#fffdb8',10)});
  return
 }
 const boss=k==='boss',width=boss?1.23:.94;
 // plated lower body, reverse joints and clawed boots
 for(let s of [-1,1]){
  let hip=[s*.139,.928,0],knee=[s*.313,.55,.16+s*.12],heel=[s*.356,.19,-.161+s*.157],toe=[s*.376,.046,.06+s*.182];
  ball(hip,.104,ink);tube(hip,knee,.147,.097,[ink,obs,iron],7);ball(knee,.117,iron);ball(add(knee,[0,.002,.095]),[.062,.063,.028],coal,7);
  tube(knee,heel,.116,.076,[ink,iron,obs],6);
  diamond(add(knee,[0,.106,.072]),add(heel,[0,-.074,.06]),.102,[pearl,slate,pearl,iron],.313);
  diamond(add(knee,[s*.061,-.077,.04]),add(knee,[s*.129,.20,.057]),.089,pearl);
  tube(heel,toe,.084,.095,ink,6);
  for(let j=-1;j<=1;j++)diamond(add(toe,[j*.054,.031,-.036]),add(toe,[j*.079,-.03,.168]),.051,[obs,iron,pearl],.32);
 }
 band([[0,.864,0,.109,.112],[0,.977,.024,.161,.132],[0,1.22,.039,.208*width,.181],[0,1.39,.061,.319*width,.189],[0,1.495,.06,.154,.152]],[iron,ink,obs,iron,ink],9);
 for(let s of [-1,1]){
  for(let i=0;i<4;i++){
   const w=(.201+.042*i)*width,y=.965+i*.117;
   diamond([0,y,.187],[s*w,y+.179,.118],.081+i*.009,[obs,iron,i===3?pearl:ink],.61,.67);
  }
  diamond([s*.12,1.254,-.07],[s*(boss?.688:.419),boss?1.828:1.993,-.258],.149,[ink,iron,obs],.34);
 }
 lit(()=>{diamond([0,1.179,.246],[0,1.44,.249],boss?.094:.056,'#ff7934',.5,.72);diamond([0,1.233,.324],[0,1.371,.323],.046,'#fff4bb',.46,.7);
  for(let s of [-1,1])tube([0,1.321,.26],[s*.208,1.412,.178],.021,.004,'#ffdf83')});
 // helmet and crown
 ball([0,1.582,.145],[.169,.183,.166],ink);
 diamond([0,1.402,.236],[0,1.78,.186],.175,[obs,iron,ink,obs],.53,.7);
 for(let s of [-1,1]){
  diamond([s*.054,1.465,.284],[s*.17,1.779,.058],.075,[pearl,iron,slate],.46);
  let horn=[[s*.103,1.659,.105],[s*.226,1.782,.03],[s*.304,1.887,.06],[s*.237,2.035,.114]];
  if(!boss)horn=[[s*.061,1.62,.236],[s*.102,1.765,.132],[s*.113,1.917,-.019]];
  rope(horn,boss?[.058,.085,.044,0]:[.067,.048,0],[ink,iron,obs],6)
 }
 lit(()=>diamond([0,1.49,.336],[0,1.684,.308],.04,'#ffbe4f',.55,.73));
 for(let s of [-1,1]){
  let count=boss?2:1;
  for(let j=0;j<count;j++)joint(s<0?1:2,()=>{
   const shoulder=[s*.322*width,1.414-j*.226,.04-j*.17],elbow=[s*(.492-j*.149)*width,1.096-j*.18,-.02-j*.029],hand=[s*(.539-j*.263)*width,.817-j*.101,.249-j*.07];
   if(boss&&s>0&&!j){hand[1]=1.102;hand[2]=.472}
   tube(shoulder,elbow,.102,.081,ink,7);ball(elbow,.087,iron);
   if(!j){
    if(boss)diamond(add(shoulder,[s*.035,-.048,.123]),add(shoulder,[s*.302,.11,.086]),.088,[gold,pearl,slate],.51,.86);
    diamond(add(shoulder,[-s*.107,-.18,.08]),add(shoulder,[s*.259,.251,-.046]),.179,[pearl,iron,pearl,slate],.56,.9);
    diamond(add(shoulder,[0,-.213,.058]),add(shoulder,[s*.246,.072,.085]),.136,[iron,pearl,pearl],.51,.78);
    diamond(add(shoulder,[0,-.104,-.063]),add(shoulder,[s*.122,.276,-.167]),.107,obs);
   }
   tube(elbow,hand,j?.075:.102,.066,obs);diamond(add(elbow,[0,.07,.067]),hand,j?.073:.098,[iron,pearl,slate],.33);
   ball(hand,[.083,.086,.096],ink,7);if(boss)for(let f=-1;f<=1;f++)rope([add(hand,[f*.04,-.017,.058]),add(hand,[f*.047,-.092,.071]),add(hand,[f*.046,-.157,.019])],[.025,.019,0],iron,5);
   if(!boss){
    let end=add(hand,[s*.161,-.57,.494]);diamond(add(hand,[0,.098,0]),end,.106,[ink,iron,obs,pearl],.2,.42);lit(()=>tube(add(hand,[0,0,.06]),end,.018,.001,amber,4))
   }
   if(boss&&s>0&&!j){
    let bottom=add(hand,[.023,-1.01,.063]),tip=add(hand,[-.08,1.104,-.071]);
    tube(bottom,tip,.032,.032,iron,8);
    for(let y of [.02,.45,.79,.81])stripe(bottom,tip,y,.05,gold,.012);
    diamond(mix(bottom,tip,.765),tip,.137,[slate,iron,obs,pearl],.41,.66);
    for(let v of [-1,1])diamond(mix(bottom,tip,.792),add(tip,[v*.132,-.218,0]),.05,iron,.64);
    lit(()=>diamond(mix(bottom,tip,.801),add(tip,[0,-.14,.041]),.018,amber,.35))
   }
  })
 }
}
function make(k){V=[];bone=0;glow=0;
 if(style[k]){legs(k);coat(k,k==='tae'?1.23:1);head(k);arms(k)}
 else monster(k);
 return new Float32Array(V)
}
const vert=`
attribute vec3 xyz,normal,color;
attribute float jointID,lit;
uniform vec2 viewport,anchor;
uniform float scale,yaw,phase,effort,motion,hit,flare,tilt;
uniform int mode;
varying vec3 shade;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 vec3 p=xyz,n=normal;
 float breathe=sin(phase*2.4)*motion;
 if(mode==2){
  p.xy-=vec2(0.0,0.9);p.xy=rot(0.13*sin(phase*1.8)*motion+effort*0.2)*p.xy;p.xy+=vec2(0.,.9);
 } else {
  if(jointID==1.||jointID==2.){
   float z=(jointID==1.?1.0:-.33);
   float a=effort*z*(mode==1?-.71:-.41)-.035*breathe;
   if(mode==1)a+=.24*effort;
   p.yz=rot(a)*(p.yz-vec2(1.42,0.04))+vec2(1.42,0.04);n.yz=rot(a)*n.yz;
  }else if(jointID>2.5){
   float fall=jointID==3.?1.82:1.02;
   float k=.066*sin(phase*2.65+(p.y*2.5))*motion+.14*effort;
   p.yz=rot(k)*(p.yz-vec2(fall,-.13))+vec2(fall,-.13);n.yz=rot(k)*n.yz;
  }
  float u=smoothstep(.6,1.3,p.y);
  float bend=u*(.078+.008*breathe+.115*effort-.12*hit);
  p.yz=rot(bend)*(p.yz-vec2(.96,0.))+vec2(.96,.0);n.yz=rot(bend)*n.yz;
  p.y+=.014*breathe*u;
 }
 p.xz=rot(-yaw)*p.xz;n.xz=rot(-yaw)*n.xz; p.xy=rot(-tilt)*p.xy;n.xy=rot(-tilt)*n.xy;
 p.yz=rot(.105)*(p.yz-vec2(.97,0.))+vec2(.97,0.);n.yz=rot(.105)*n.yz;
 float persp=5.6/(5.6-p.z);
 vec2 pixel=anchor+vec2(p.x*persp,-((p.y-.92)*persp+.92))*scale;
 gl_Position=vec4(pixel.x*2./viewport.x-1.,1.-pixel.y*2./viewport.y,-.42*p.z,1.);
 n=normalize(n);if(n.z<0.)n=-n;
 vec3 light=normalize(vec3(-.55,.88,.56));
 float df=dot(n,light);
 float lam=df<-.12?.58:df<.38?.76:df<.76?.94:1.02;
 float rim=pow(max(0.,1.-abs(n.z)),3.);
 vec3 edge=mix(vec3(.17,.42,.72),vec3(1.,.61,.31),smoothstep(-.8,.85,n.x));
 vec3 c=color*lam+vec3(.028,.041,.08)*(1.-df)*.5+rim*edge*.54;
 shade=mix(mix(c,color*1.15+vec3(.045),lit),vec3(1.,.83,.69),hit*.72);shade+=vec3(1.,.58,.065)*flare;
}`;
const frag=`precision mediump float;varying vec3 shade;uniform float opacity;void main(){gl_FragColor=vec4(shade,opacity);}`;
class MeshStage{
 constructor(canvas){
  let gl=this.g=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:false,preserveDrawingBuffer:false});
  if(!gl)throw Error('WebGL context unavailable');
  this.canvas=canvas;this.turn=0;this.objects={};this.init();
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());canvas.addEventListener('webglcontextrestored',()=>this.init())
 }
 init(){
  let g=this.g;
  function shader(type,src){let s=g.createShader(type);g.shaderSource(s,src);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));return s}
  let program=this.p=g.createProgram();g.attachShader(program,shader(g.VERTEX_SHADER,vert));g.attachShader(program,shader(g.FRAGMENT_SHADER,frag));g.linkProgram(program);
  if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));g.useProgram(program);
  this.a=['xyz','normal','color','jointID','lit'].map(a=>g.getAttribLocation(program,a));
  this.u=Object.fromEntries(['viewport','anchor','scale','yaw','phase','effort','motion','hit','opacity','mode','flare','tilt'].map(k=>[k,g.getUniformLocation(program,k)]));
  this.objects={};
  g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.clearColor(0,0,0,0)
 }
 get(key){
  if(!this.objects[key]){
   const g=this.g,data=make(key),buf=g.createBuffer();
   g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);this.objects[key]={buf,count:data.length/11}
  }
  return this.objects[key]
 }
 resize(w,h,d){
  const el=this.canvas;el.width=Math.round(w*d);el.height=Math.round(h*d);
  this.g.viewport(0,0,el.width,el.height);this.w=w;this.h=h
 }
 draw(poses,b,motion){
  const g=this.g,U=this.u;if(g.isContextLost())return;
  g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.useProgram(this.p);g.uniform2f(U.viewport,this.w,this.h);
  for(let p of poses){
   let {u,x,y,h,effort,bob,hit,tm}=p,key=u.key,obj=this.get(key);
   // Each fighter occupies an independent depth range, composited far to near on the bridge.
   g.clear(g.DEPTH_BUFFER_BIT);g.bindBuffer(g.ARRAY_BUFFER,obj.buf);
   for(let i=0;i<5;i++){const a=this.a[i];if(a<0)continue;g.enableVertexAttribArray(a);g.vertexAttribPointer(a,i<3?3:1,g.FLOAT,false,44,[0,12,24,36,40][i])}
   let facing=p.yaw??(u.ally?(u.slot===0?2.05:1.51):key==='eye'?-.44:key==='boss'?-.45:-.74);
   g.uniform1f(U.yaw,facing+this.turn+.13*effort+.02*bob);
   g.uniform1f(U.scale,h/(key==='eye'?1.8:key==='si'?2.42:key==='boss'?2.18:key==='yun'?2.16:1.98));
   g.uniform2f(U.anchor,x,y);g.uniform1f(U.phase,tm*.001+u.slot*1.36);
   g.uniform1f(U.effort,effort);g.uniform1f(U.motion,motion?1:0);g.uniform1f(U.hit,Math.max(0,1-hit/205));g.uniform1f(U.opacity,p.alpha);g.uniform1f(U.flare,p.flash||0);g.uniform1f(U.tilt,p.tilt||0);
   g.uniform1i(U.mode,key==='eye'?2:u.ally?0:1);
   g.drawArrays(g.TRIANGLES,0,obj.count)
  }
 }
}
window.MeshStage=MeshStage;
})();
