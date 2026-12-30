/* ================== 코스 생성 ================== */
const PAR_PATTERN=[4,3,5,4,4,3,4,5,4];
/* ── 혼자하기: 스테이지 ── */
const CHAPTERS=[
  {name:'첫 라운드',desc:'퍼펙트존·클럽·퍼팅·벙커… 골프의 기본을 하나씩 익혀요. 바람은 약해요.'},
  {name:'바람을 읽어라',desc:'맞바람·뒷바람·옆바람. 바람에 맞춰 클럽과 방향을 바꿔야 해요.'},
  {name:'실전 라운드',desc:'2~3홀을 이어서 쳐요. 바람이 세고, 물과 벙커가 많아져요.'},
];
const STAGE_THEMES=[
  ['퍼펙트존','게이지가 빛나는 퍼펙트존에서 멈추면 CRITICAL! 거리와 방향이 정확해져요.'],
  ['클럽 고르기','남은 거리에 맞는 클럽을 골라요. 클럽마다 최대 거리가 달라요.'],
  ['드라이버 티샷','파4는 드라이버로 멀리 보내고, 두 번째 샷으로 그린을 노려요.'],
  ['그린 위 퍼팅','그린에서는 퍼터! 경사 화살표 쪽으로 공이 휘어요.'],
  ['벙커 탈출','벙커에 빠지면 샌드웨지(SW). 다른 클럽은 거리가 크게 줄어요.'],
  ['낮게 굴리기','공 윗부분을 치면 낮게 깔려서 많이 굴러가요.'],
  ['드로우와 페이드','공 옆을 치면 휘어요. 오른쪽을 치면 왼쪽으로 휘는 드로우.'],
  ['페널티 구역','물에 빠지면 1벌타. 돌아가는 길이 더 빠를 때도 있어요.'],
  ['바람 맛보기','바람이 불기 시작해요. 깃발과 나침반으로 바람을 읽어요.'],
  ['첫 관문','지금까지 배운 걸 모두 써서 보기 이내로 끝내요.'],
  ['맞바람','맞바람은 뒷바람보다 거리에 더 큰 영향을 줘요. 한 클럽 길게!'],
  ['뒷바람','뒷바람이면 공이 더 멀리 가요. 한 클럽 짧게 잡아요.'],
  ['옆바람','바람이 불어오는 쪽을 보고 쳐서 바람에 태워 보내요.'],
  ['웨지와 바람','로프트가 큰 웨지는 높이 떠서 바람을 많이 타요.'],
  ['파5 공략','파5는 세 번 만에 그린에 올리는 홀. 무리하지 말고 나눠 가요.'],
  ['바람 아래로','센 바람엔 공 윗부분을 쳐서 낮게. 바람을 덜 타요.'],
  ['롱 퍼트','먼 퍼트는 홀 근처에 붙이는 게 먼저예요.'],
  ['물 넘기기','캐리(날아가는 거리)로 물을 넘겨야 해요. 런은 계산하지 마세요.'],
  ['바뀌는 바람','한 번 칠 때마다 바람이 바뀔 수 있어요. 매번 다시 확인!'],
  ['두 번째 관문','센 바람 속에서 보기 이내로 끝내요.'],
];
// 스테이지별로 나오는 조각 종류(스테이지 주제에 맞춤), 챕터마다 한 줄
const STAGE_PARTS=[
  ['iron','iron','wood','putter','wedge','wood','iron','wedge','iron','wood'],
  ['iron','wood','iron','wedge','wood','wood','putter','iron','wedge','iron'],
  ['wood','iron','wedge','putter','wood','iron','wedge','iron','wood','putter'],
];
function stageDef(n){
  const ch=Math.ceil(n/10),i=(n-1)%10;
  const P1=[3,3,4,3,4,3,4,3,4,4],P2=[4,4,4,3,5,4,3,4,5,5];
  const holes=ch<3?1:(i<4?2:3);
  const pars=ch===1?[P1[i]]:ch===2?[P2[i]]:Array.from({length:holes},(_,k)=>[4,3,5,4,4,3,5,4,3][(i*2+k)%9]);
  const wmin=ch===1?0:ch===2?2+i*.2:4+i*.25, wmax=ch===1?(i<8?.4+i*.25:2.5+(i-8)*.5):ch===2?4.5+i*.25:6.5+i*.3;
  const th=ch<3?STAGE_THEMES[(ch-1)*10+i]:[`라운드 ${i+1}`,`${holes}홀 연속 라운드. 홀마다 바람과 코스가 달라요.`];
  return{n,ch,i,holes,pars,wmin,wmax,water:ch===1?(i===7||i===9?1:i<5?0:.3):ch===2?(i===7?1:.5):.7,
    allow:ch<3?1:holes,base:20+n*10,part:STAGE_PARTS[(ch-1)%3][i],title:th[0],tip:th[1],seed:(n*7919+13)>>>0};
}
const STAGE_COUNT=30;
const SAVE_KEY='todayGolf.v1';
let SAVE={coins:0,stars:{},lv:{},parts:{},best:{},dailyDone:0,paid:[]};
try{const v=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');if(v&&typeof v==='object')SAVE=Object.assign(SAVE,v)}catch(e){}
function saveGame(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(SAVE))}catch(e){}}
function stageUnlocked(n){return n===1||(SAVE.stars[n-1]||0)>0}
function genCourse(idx){
  const ST=G.stage||(G.training&&G.training.course)||(G.online&&G.online.course);
  rnd=mulberry32(ST?((ST.seed+idx*104729)>>>0):(((Date.now()&0xffffff)^(idx*2654435761))>>>0));
  const par=ST?ST.pars[idx]:idx===0&&G.setup.holes===1?[3,4,5][Math.floor(rnd()*3)]:PAR_PATTERN[(idx+G.parShift)%PAR_PATTERN.length];
  const L=Math.round(par===3?R(125,180):par===4?R(300,385):R(445,505));
  const dog=par===3?R(-8,8):(rnd()<.5?-1:1)*R(.05,.18)*L;
  const gx=par===3?R(-6,6):R(-1,1)*L*.06;
  const P0={x:0,y:0},P1={x:dog,y:-L*.55},P2={x:gx,y:-L};
  const pts=[];
  for(let i=0;i<=100;i++){const t=i/100,u=1-t;pts.push({x:u*u*P0.x+2*u*t*P1.x+t*t*P2.x,y:u*u*P0.y+2*u*t*P1.y+t*t*P2.y})}
  const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+dist(pts[i],pts[i-1]));
  const total=cum[cum.length-1];
  const end=pts[100],prv=pts[99],tl=dist(end,prv);
  const tan={x:(end.x-prv.x)/tl,y:(end.y-prv.y)/tl};
  const greenR=R(12,16);
  const fwHalf=par===3?R(11,14):R(15,20);
  const roughHalf=fwHalf+R(20,26);
  const roughLine=[{x:0,y:18},...pts,{x:end.x+tan.x*35,y:end.y+tan.y*35}];
  const fwStart=par===3?total-48:38, fwEnd=total-greenR+3;
  const fwLine=pts.filter((p,i)=>cum[i]>=fwStart&&cum[i]<=fwEnd);
  const green={x:gx,y:-L,r:greenR};
  const pa=R(0,Math.PI*2),pr=R(0,greenR*.55);
  const pin={x:gx+Math.cos(pa)*pr,y:-L+Math.sin(pa)*pr};
  const atLen=s=>{let i=1;while(i<100&&cum[i]<s)i++;const a=pts[i-1],b=pts[i];const d=dist(a,b);return{p:a,t:{x:(b.x-a.x)/d,y:(b.y-a.y)/d}}};
  const bunkers=[],waters=[];
  const angs=[Math.PI/2+.75,Math.PI/2-.75,Math.PI,0,-Math.PI/2,Math.PI/2];
  // 섞기: sort(난수)는 기기(브라우저 엔진)마다 결과가 달라서, 온라인에서 코스가 같도록 직접 섞는다
  for(let i=angs.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[angs[i],angs[j]]=[angs[j],angs[i]]}
  const nb=1+Math.floor(rnd()*3);
  for(let i=0;i<nb;i++){const a=angs[i],d=greenR+R(5,8);bunkers.push({x:gx+Math.cos(a)*d,y:-L+Math.sin(a)*d,rx:R(5.5,8.5),ry:R(3.5,5.5),rot:a+Math.PI/2})}
  if(par>3){
    const nf=1+Math.floor(rnd()*2);
    for(let i=0;i<nf;i++){const s=R(200,240)+i*R(-20,25);const {p,t}=atLen(s);const side=rnd()<.5?-1:1;const off=fwHalf+R(-5,2);
      bunkers.push({x:p.x-t.y*off*side,y:p.y+t.x*off*side,rx:R(8,12),ry:R(4,6),rot:Math.atan2(t.y,t.x)})}
  }
  if(rnd()<(ST?ST.water:.6)){
    if(par===3){const {p,t}=atLen(total-greenR-R(14,22));waters.push({x:p.x,y:p.y,rx:R(6,9),ry:fwHalf+R(10,18),rot:Math.atan2(t.y,t.x)})}
    else{const s=total*R(.35,.72);const {p,t}=atLen(s);const side=rnd()<.5?-1:1;const off=fwHalf+R(8,16);
      waters.push({x:p.x-t.y*off*side,y:p.y+t.x*off*side,rx:R(16,26),ry:R(9,14),rot:Math.atan2(t.y,t.x)})}
  }
  const trees=[];
  for(let k=0;k<170;k++){const i=Math.floor(R(0,roughLine.length-1));const a=roughLine[i],b=roughLine[i+1];const dx=b.x-a.x,dy=b.y-a.y,dl=Math.hypot(dx,dy)||1;const side=rnd()<.5?-1:1;const off=roughHalf+R(5,60);
    trees.push({x:a.x-dy/dl*off*side,y:a.y+dx/dl*off*side,r:R(3,6.5),c:rnd()})}
  const markers=[];
  [[200,THEME.course.markers[200]],[150,THEME.course.markers[150]],[100,THEME.course.markers[100]]].forEach(([d,c])=>{if(d>L-40)return;let best=null,bd=1e9;for(const p of pts){const e=Math.abs(dist(p,green)-d);if(e<bd){bd=e;best=p}}if(best)markers.push({x:best.x,y:best.y,d,c})});
  const sa=R(0,Math.PI*2),sm=R(.05,.3);
  const slope={x:Math.cos(sa)*sm,y:Math.sin(sa)*sm,m:sm};
  rnd=Math.random;
  return {par,L,pts,roughLine,fwLine,fwHalf,roughHalf,green,pin,bunkers,waters,trees,markers,slope,tee:{x:0,y:0}};
}
function surface(p){
  const C=G.course;
  if(dist(p,C.green)<=C.green.r)return'green';
  if(Math.abs(p.x)<=5&&p.y<=4&&p.y>=-4)return'tee';
  for(const w of C.waters)if(inEll(p,w))return'water';
  for(const b of C.bunkers)if(inEll(p,b))return'bunker';
  if(dist(p,C.green)<=C.green.r+3)return'fringe';
  if(C.fwLine.length>1&&lineDist(p,C.fwLine)<=C.fwHalf)return'fairway';
  if(lineDist(p,C.roughLine)<=C.roughHalf)return'rough';
  return'ob';
}

