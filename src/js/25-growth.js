/* ================== 클럽 성장 · 클럽 훈련 ==================
   숫자 조절은 이 파일 위쪽 표만 바꾸면 돼요.
   레벨업 = 골드, 등급업(Lv4→5, Lv7→8) = 골드 + 조각. 비거리는 올리지 않아요(클럽별 거리를 익히는 게임이라서). */
const MAX_LV=10,MULTI_LV=5;                                  // 같이하기 기본: 모두 Lv5
const LV_COST=[80,120,180,260,380,520,700,920,1200];         // Lv1→2 … Lv9→10 골드
const GRADES=[
  {name:'연습용',from:1,disp:1,wind:1,parts:0},
  {name:'정규',from:5,disp:.9,wind:.95,parts:10},            // 좌우 흔들림 -10%, 바람 -5%
  {name:'프로',from:8,disp:.8,wind:.9,parts:30},
];
const PARTS={wood:'우드',iron:'아이언',wedge:'웨지',putter:'퍼터'};
const PART_OF={'1W':'wood','3W':'wood','5I':'iron','7I':'iron','9I':'iron','PW':'wedge','SW':'wedge','PT':'putter'};
const DRILL_SHOTS=5,DRILL_GOLD=20;                           // 훈련 1번 = 5샷, 점수 1점당 골드
const MULTI_GOLD=20,MULTI_WIN=1.5;                           // 온라인 같이하기: 끝까지 치면 홀당 골드, 1등(동점 포함) 배수
const DRILLS={
  wood:{name:'티샷 훈련',desc:'페어웨이에 멀리 보내기',goal:'페어웨이 2점, 드라이버 253m·3번 우드 225m 넘기면 3점, 러프 1점',wmax:6,par:5},
  iron:{name:'아이언 훈련',desc:'100~165m에서 그린 노리기',goal:'핀까지 6m 3점 · 12m 2점 · 22m 1점',cut:[6,12,22],wmax:7,par:4},
  wedge:{name:'어프로치 훈련',desc:'35~100m와 벙커에서 붙이기',goal:'핀까지 3m 3점 · 7m 2점 · 14m 1점',cut:[3,7,14],wmax:6,par:4},
  putter:{name:'퍼팅 훈련',desc:'경사 읽고 넣기',goal:'홀인 3점 · 1m 2점 · 2m 1점',cut:[0,1,2],wmax:3,par:4},
};
const partTag=(t,n)=>`<span class="part ${t}">${PARTS[t]} 조각${n==null?'':` ${n}`}</span>`;

const myLv=id=>clamp(SAVE.lv[id]||1,1,MAX_LV);
const gradeOf=lv=>lv>=GRADES[2].from?2:lv>=GRADES[1].from?1:0;
const zoneOf=lv=>.10+.012*(lv-1);
/* 지금 경기에서 쓰는 레벨: 같이하기는 모두 같은 클럽이 기본 */
function clubLv(c){return G.stage||G.training||(G.online||G.setup).ownClub?myLv(c.id):MULTI_LV}
const clubGrade=c=>GRADES[gradeOf(clubLv(c))];
/* 다음 레벨 비용. parts가 0보다 크면 등급업 */
function upCost(id){const lv=myLv(id);if(lv>=MAX_LV)return null;const g=GRADES.find(x=>x.from===lv+1);return{gold:LV_COST[lv-1],parts:g?g.parts:0,type:PART_OF[id]}}
function upgradeClub(id){
  const c=upCost(id);if(!c||SAVE.coins<c.gold||(SAVE.parts[c.type]||0)<c.parts)return false;
  SAVE.coins-=c.gold;SAVE.parts[c.type]=(SAVE.parts[c.type]||0)-c.parts;SAVE.lv[id]=myLv(id)+1;saveGame();return true;
}
function addParts(t,n){SAVE.parts[t]=(SAVE.parts[t]||0)+n}

/* 오늘의 훈련: 날마다 종류가 바뀌고, 그날 첫 번째는 보상 2배 */
const dayNo=()=>{const d=new Date();return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)};
const todayDrill=()=>Object.keys(DRILLS)[dayNo()%4];
const todayBonus=t=>t===todayDrill()&&SAVE.dailyDone!==dayNo();

function startTraining(type){
  const D=DRILLS[type];
  G.stage=null;G.online=null;
  G.training={type,k:0,pts:[],course:{seed:Math.floor(Math.random()*2**31),pars:Array(DRILL_SHOTS).fill(D.par),water:type==='wood'?.5:.3,wmin:0,wmax:D.wmax}};
  G.players=[{name:'나',color:PCOL[0],scores:[],strokes:0,pos:{x:0,y:0},lie:'tee',done:false}];
  G.honor=[0];G.order=[0];G.oi=0;G.hi=0;G.parHist=[];G.started=true;
  closeModals();$('#plist').classList.remove('on');
  nextDrill();
}
/* 샷마다 거리·라이·바람을 새로 뽑아서 같은 상황이 반복되지 않게 */
function drillSpot(T){
  const C=G.course,near=(d,side)=>{let b=C.pts[0],e=1e9;for(const q of C.pts){const v=Math.abs(dist(q,C.pin)-d);if(v<e){e=v;b=q}}return{x:b.x+(Math.random()*2-1)*side,y:b.y}};
  const pick=(make,ok)=>{let p;for(let i=0;i<80;i++){p=make();if(ok.includes(surface(p)))return p}return near(120,0)};
  if(T.type==='wood')return T.k%2===0?{x:0,y:0}:pick(()=>near(R(230,300),C.fwHalf*.6),['fairway']);
  if(T.type==='iron')return pick(()=>near(R(100,165),C.fwHalf*1.5),T.k===3?['rough']:['fairway']);
  if(T.type==='wedge'){
    if(T.k===2){const b=C.bunkers[0];return{x:b.x,y:b.y}}
    return pick(()=>near(R(35,100),C.fwHalf*1.4),T.k===4?['rough']:['fairway']);
  }
  const far=[2.5,4,6,8,11][T.k];
  return pick(()=>{const a=R(0,Math.PI*2),d=far*R(.8,1.2);return{x:C.pin.x+Math.cos(a)*d,y:C.pin.y+Math.sin(a)*d}},['green']);
}
function nextDrill(){
  const T=G.training,p=G.players[0],D=DRILLS[T.type];
  if(T.k>=DRILL_SHOTS){showTrainResult();return}
  if(T.k===0||(T.type==='wood'&&T.k%2===0)){G.course=genCourse(T.type==='wood'?T.k:0);buildScene()}
  p.pos=drillSpot(T);p.lie=surface(p.pos);p.strokes=0;p.done=false;G.shot=null;
  rollWind();G.windFlash=1;
  beginTurn(true);
  banner(`${T.k+1} / ${DRILL_SHOTS}`,`${LIE[p.lie]} · 핀까지 ${fmtD(dist(p.pos,pin()))}${T.type==='putter'?'':` · 바람 ${G.wind.spd.toFixed(1)}m/s`}`,1300);
}
function drillScore(type,shot,d){
  const r=shot.roll.res,D=DRILLS[type];
  if(r==='water'||r==='ob')return 0;
  if(r==='holed')return 3;
  if(type==='wood'){const s=surface(shot.roll.end);if(s==='bunker')return 0;if(s==='rough')return 1;return dist(shot.start,shot.roll.end)>=shot.club.max*1.1?3:2}
  return d<=D.cut[0]?3:d<=D.cut[1]?2:d<=D.cut[2]?1:0;
}
function finishDrill(){
  const T=G.training,p=cur(),s=G.shot,d=dist(s.roll.end,pin()),r=s.roll.res,pt=drillScore(T.type,s,d);
  T.pts.push(pt);
  if(r==='holed'){p.pos={...pin()};burst(pin(),THEME.fx.hole[0],40);haptic('hole')}
  else{p.pos={...s.roll.end};p.lie=surface(p.pos);if(!pt)haptic('bad')}
  const where=r==='holed'?'홀인!':r==='water'?'물에 빠졌어요':r==='ob'?'OB':T.type==='wood'?`${LIE[p.lie]} · ${Math.round(dist(s.start,s.roll.end))}m`:`핀까지 ${fmtD(d)}`;
  fxText(pt?`+${pt}점`:'0점',pt===3?'':pt?'alt':'bad',where);
  updateHUD();
  T.k++;setTimeout(()=>{if(G.training===T)nextDrill()},1700);
}
