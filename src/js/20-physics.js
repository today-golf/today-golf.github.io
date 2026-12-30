/* ================== 상태 ================== */
const G={
  setup:{mode:'solo',count:2,names:['나'],holes:3,ownClub:false},
  parShift:0,hi:0,course:null,players:[],honor:[],order:[],oi:0,
  wind:{dir:0,spd:0},phase:'idle',aim:0,aimTouched:false,club:3,imp:{h:0,v:0},
  gauge:{v:0,d:1,zc:.5,zw:.1,need:.5},shot:null,anim:null,
  fx:[],trail:[],streaks:[],pred:null,busy:false
};
const cur=()=>G.players[G.order[G.oi]];
const pin=()=>G.course.pin;

/* ================== 물리 보정 ================== */
function lieMods(c,lie){
  if(c.putter)return{dist:1,disp:lie==='green'?1:1.6};
  let d=1,s=1;
  if(lie==='rough'){d=.85;s=1.5}
  if(lie==='bunker'){if(c.id==='SW'){d=.9;s=1.2}else{d=.55;s=2.2}}
  if(c.id==='1W'&&lie!=='tee'){d*=.92;s*=1.6}
  return{dist:d,disp:s};
}
function impMods(c){
  if(c.putter)return{carry:1,roll:1,wind:1,apex:1,curve:0};
  const v=G.imp.v,h=G.imp.h;
  return{carry:v>0?1-.18*v:1-.06*-v, roll:v>0?1+1.5*v:1-.7*-v, wind:v>0?1-.35*v:1+.45*-v, apex:v>0?1-.5*v:1+.35*-v, curve:-h*.13};
}
const landFactor=s=>s==='green'?.85:s==='rough'?.3:(s==='bunker'||s==='water'||s==='ob')?0:1;
function reachOf(c,lie){if(c.putter)return 30;return c.max*lieMods(c,lie).dist*(1+c.roll)}
function puttTravel(power,start,a){
  const D=dirVec(a);let v=Math.sqrt(2*FRIC.green*30*power),x=start.x,y=start.y,tr=0;const dt=1/60;
  for(let i=0;i<4000;i++){const s=surface({x,y});if(s==='water'||s==='ob'||s==='bunker')break;v-=(FRIC[s]||40)*dt;if(v<=0)break;x+=D.x*v*dt;y+=D.y*v*dt;tr+=v*dt}
  return tr;
}
function calcNeed(p,c){
  const d=dist(p.pos,pin());
  if(c.putter){const a=angleTo(p.pos,pin()),target=d+.3;let lo=0,hi=1.3;for(let k=0;k<18;k++){const m=(lo+hi)/2;if(puttTravel(m,p.pos,a)<target)lo=m;else hi=m}return(lo+hi)/2}
  const m=lieMods(c,p.lie),im=impMods(c);
  return d/(c.max*m.dist*im.carry*(1+c.roll*im.roll));
}
function zoneWidth(){return zoneOf(clubLv(CLUBS[G.club]))}
function windVec(){return{x:Math.sin(G.wind.dir)*G.wind.spd,y:-Math.cos(G.wind.dir)*G.wind.spd}}
function windRel(a){const W=windVec(),D=dirVec(a),P=perpVec(a);return{along:W.x*D.x+W.y*D.y,cross:W.x*P.x+W.y*P.y}}

/* ================== 샷 계산 ================== */
function simRoll(start,vel){
  const S=G.course.slope,pn=pin();
  let x=start.x,y=start.y,vx=vel.x,vy=vel.y,res='stop',lipped=false;const dt=1/120;const pts=[{x,y}];
  for(let i=0;i<8000;i++){
    const sp=Math.hypot(vx,vy),s=surface({x,y});
    if(s==='water'||s==='ob'){res=s;break}
    if(s==='bunker'&&i>0){res='bunker';break}
    const dp=Math.hypot(x-pn.x,y-pn.y);
    if(dp<.18&&!lipped){
      if(sp<1.3){res='holed';x=pn.x;y=pn.y;pts.push({x,y});break}
      lipped=true;const a=(Math.random()-.5)*1.1,c=Math.cos(a),sn=Math.sin(a);const nx=vx*c-vy*sn,ny=vx*sn+vy*c;vx=nx*.7;vy=ny*.7;
    }
    if(dp>.4)lipped=false;
    const f=FRIC[s]||3;
    if(sp<f*dt*1.2+.01)break;
    let ax=-vx/sp*f,ay=-vy/sp*f;
    if(s==='green'){ax+=S.x;ay+=S.y}
    vx+=ax*dt;vy+=ay*dt;x+=vx*dt;y+=vy*dt;
    if(i%3===0)pts.push({x,y});
  }
  pts.push({x,y});
  return{pts,res,end:{x,y}};
}
/* 날아가는 길 (온라인에서 다른 사람 샷을 보여 줄 때도 씀) */
function flightPath(start,a,carry,drift,curve){const D=dirVec(a),P=perpVec(a);
  return t=>({x:start.x+D.x*carry*t+P.x*(drift*(.4*t+.6*t*t)+curve*t*t),y:start.y+D.y*carry*t+P.y*(drift*(.4*t+.6*t*t)+curve*t*t)})}
function computeShot(p,c,g,crit){
  const need=G.gauge.need,m=lieMods(c,p.lie),im=impMods(c);
  const power=crit?Math.min(need,1.1):clamp(g+gauss()*.012,.01,1);
  const errDeg=crit?0:gauss()*c.disp*clubGrade(c).disp*m.disp*(1+2.5*Math.abs(g-G.gauge.zc));
  const a=G.aim+errDeg*Math.PI/180;
  const D=dirVec(a),P=perpVec(a),start={x:p.pos.x,y:p.pos.y};
  const shot={club:c,crit,power,start,a,errDeg};
  if(c.putter){
    const v0=Math.sqrt(2*FRIC.green*30*power);
    shot.flight=null;shot.roll=simRoll(start,{x:D.x*v0,y:D.y*v0});shot.carry=0;
  }else{
    const {along,cross}=windRel(a);
    const sens=c.wind*clubGrade(c).wind*im.wind;
    let carry=c.max*m.dist*im.carry*power;
    carry*=along>=0?1+along*.011*sens:1+along*.02*sens;
    const T=1.6+carry/45;
    const drift=cross*T*sens*.3, curve=im.curve*carry;
    const f=flightPath(start,a,carry,drift,curve);
    const land=f(1);
    const rd={x:D.x*carry+P.x*(drift*1.6+curve*2),y:D.y*carry+P.y*(drift*1.6+curve*2)},rl=Math.hypot(rd.x,rd.y)||1;
    const apex=c.apex*im.apex*Math.min(1,.4+power*.6);
    shot.flight={f,carry,apex,dur:clamp(.9+carry/110,.9,3),land,drift,curve,along,cross};
    shot.carry=carry;
    const ls=surface(land);
    if(ls==='water'||ls==='ob'){shot.roll={pts:[land],res:ls,end:land}}
    else if(ls==='bunker'){shot.roll={pts:[land],res:'bunker',end:land}}
    else if(dist(land,pin())<.15){shot.roll={pts:[pin()],res:'holed',end:pin()}}
    else{
      const rollDist=carry*c.roll*im.roll*landFactor(ls);
      const v0=Math.sqrt(2*(FRIC[ls]||3)*Math.max(0,rollDist));
      shot.roll=v0>.05?simRoll(land,{x:rd.x/rl*v0,y:rd.y/rl*v0}):{pts:[land],res:'stop',end:land};
    }
  }
  return shot;
}
function predict(p,c){
  const need=G.gauge.need,a=G.aim,D=dirVec(a),P=perpVec(a),s=p.pos;
  if(c.putter){const len=Math.min(dist(s,pin())+.3,puttTravel(1,s,a));return{putt:true,end:{x:s.x+D.x*len,y:s.y+D.y*len},len}}
  const m=lieMods(c,p.lie),im=impMods(c),power=Math.min(need,1);
  const carry=c.max*m.dist*im.carry*power,curve=im.curve*carry;
  const path=[];for(let i=0;i<=48;i++){const t=i/48;path.push({x:s.x+D.x*carry*t+P.x*curve*t*t,y:s.y+D.y*carry*t+P.y*curve*t*t})}
  const land=path[48];const ls=surface(land);
  const rollDist=carry*c.roll*im.roll*landFactor(ls);
  const rd={x:D.x*carry+P.x*curve*2,y:D.y*carry+P.y*curve*2},rl=Math.hypot(rd.x,rd.y)||1;
  const rend={x:land.x+rd.x/rl*rollDist,y:land.y+rd.y/rl*rollDist};
  const spread=Math.max(2,carry*Math.tan(c.disp*clubGrade(c).disp*m.disp*Math.PI/180)*1.4);
  return{path,land,rend,carry,rollDist,spread,apex:c.apex*im.apex*Math.min(1,.4+power*.6)};
}

