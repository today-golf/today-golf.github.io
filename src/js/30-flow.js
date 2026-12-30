/* ================== 게임 흐름 ================== */
function startGame(){
  const S=G.setup;G.training=null;G.online=null;
  if(G.stage)S.holes=G.stage.holes;
  const names=G.stage?['나']:S.names.slice(0,S.count).map((n,i)=>n.trim()||`플레이어${i+1}`);
  G.players=names.map((n,i)=>({name:n,color:PCOL[i],scores:[],strokes:0,pos:{x:0,y:0},lie:'tee',done:false}));
  G.honor=G.players.map((_,i)=>i);
  G.parShift=Math.floor(Math.random()*PAR_PATTERN.length);
  G.hi=0;G.started=true;
  closeModals();
  $('#plist').classList.toggle('on',G.players.length>1);
  startHole();
}
function rollWind(){const W=G.stage||(G.training&&G.training.course),lo=W?W.wmin:0,hi=W?W.wmax:9;const s=lo+Math.pow(Math.random(),1.25)*(hi-lo);G.wind={dir:Math.random()*Math.PI*2,spd:Math.round(s*10)/10}}
function startHole(){
  G.course=genCourse(G.hi);G.parHist[G.hi]=G.course.par;
  G.players.forEach(p=>{p.strokes=0;p.pos={x:0,y:0};p.lie='tee';p.done=false;p.picked=false});
  rollWind();
  const C=G.course;
  buildScene();G.shot=null;
  startRound(true);
  banner(G.stage?`STAGE ${G.stage.n}${G.stage.holes>1?` · HOLE ${G.hi+1}`:''}`:`HOLE ${G.hi+1}`,`PAR ${C.par} · ${Math.round(dist(C.tee,C.pin))}m  ·  바람 ${G.wind.spd.toFixed(1)}m/s`,1600);
}
function startRound(first){
  const act=G.players.map((_,i)=>i).filter(i=>!G.players[i].done);
  if(first)G.order=G.honor.filter(i=>act.includes(i));
  else G.order=act.sort((a,b)=>dist(G.players[b].pos,pin())-dist(G.players[a].pos,pin()));
  G.oi=0;beginTurn(first);
}
function beginTurn(first){
  const p=cur();
  G.phase='aim';G.imp={h:0,v:0};G.aimTouched=false;G.trail=[];G.genTip=Math.random();
  G.club=autoClub(p);
  G.aim=defaultAim(p,CLUBS[G.club]);
  refreshNeed();
  renderClubs();drawImpact();updateHUD();updateTip();setGolferColor(p.color);
  $('#shotBtn').disabled=false;$('#shotBtn').textContent='스윙 시작';$('#shotBtn').classList.remove('stop');
  if(G.players.length>1&&!first)banner(p.name,`${p.strokes+1}번째 샷 · 핀까지 ${fmtD(dist(p.pos,pin()))}`,1100,p.color);
}
function autoClub(p){
  const d=dist(p.pos,pin());
  if(G.training){const T=G.training.type,L=CLUBS.map((_,i)=>i).filter(i=>PART_OF[CLUBS[i].id]===T&&!(i===0&&p.lie!=='tee'));
    return p.lie==='bunker'&&T==='wedge'?6:[...L].reverse().find(i=>reachOf(CLUBS[i],p.lie)>=d)??L[0]}
  if(p.lie==='green'||(p.lie==='fringe'&&d<14))return 7;
  const order=[6,5,4,3,2,1,0];
  for(const i of order){if(i===0&&p.lie!=='tee')continue;if(reachOf(CLUBS[i],p.lie)>=d)return i}
  return p.lie==='tee'?0:1;
}
function defaultAim(p,c){
  const d=dist(p.pos,pin()),reach=reachOf(c,p.lie);
  if(c.putter||reach>=d*.95)return angleTo(p.pos,pin());
  let best=null,bd=1e9;const dg=dist(p.pos,G.course.green);
  for(const q of G.course.pts){if(dist(q,G.course.green)>=dg)continue;const e=Math.abs(dist(p.pos,q)-reach*.92);if(e<bd){bd=e;best=q}}
  return best?angleTo(p.pos,best):angleTo(p.pos,pin());
}
function refreshNeed(){
  const p=cur(),c=CLUBS[G.club];
  const need=calcNeed(p,c),w=zoneWidth();
  G.gauge.need=need;G.gauge.zw=w;
  G.gauge.zc=need>=1-w/2?1-w/2:clamp(need,w/2+.02,1-w/2);
  G.pred=predict(p,c);
  updateInfo();
}
function startSwing(){
  if(G.phase!=='aim')return;
  refreshNeed();
  G.phase='gauge';G.gauge.v=0;G.gauge.d=1;
  const z=$('#gZone');z.style.bottom=((G.gauge.zc-G.gauge.zw/2)*100)+'%';z.style.height=(G.gauge.zw*100)+'%';
  $('#gNum').textContent='';
  $('#gauge').classList.add('on');
  const b=$('#shotBtn');b.textContent='멈춰!';b.classList.add('stop');
}
function stopSwing(){
  if(G.phase!=='gauge')return;
  const g=G.gauge.v,crit=Math.abs(g-G.gauge.zc)<=G.gauge.zw/2;
  const p=cur(),c=CLUBS[G.club];
  const shot=computeShot(p,c,g,crit);
  G.shot=shot;
  $('#gNum').textContent=crit?Math.round(shot.power*100):Math.round(g*100);
  const b=$('#shotBtn');b.disabled=true;b.classList.remove('stop');b.textContent='...';
  if(crit){
    const n=G.gauge.need;
    haptic('crit');
    fxText('CRITICAL!','', n>1?`최대 힘 돌파! POWER ${Math.round(shot.power*100)}`:'거리·방향 완벽!');
    burst(p.pos,THEME.fx.crit,26);
  }
  setTimeout(()=>{$('#gauge').classList.remove('on')},650);
  G.phase='swing';G.swingT=0;G.swingFrom=G.swingAng||0;
  if(G.online)netShot();
}
function finishShot(){
  if(!G.shot)return;
  const p=cur(),s=G.shot,res=s.roll.res,c=s.club;
  p.strokes++;
  if(G.training)return finishDrill();
  const start=s.start;let msg='',hold=1300;
  const total=dist(start,s.roll.end);
  if(res==='holed'){
    p.done=true;p.pos={...pin()};
    const diff=p.strokes-G.course.par;
    const nm=p.strokes===1?'홀인원':scoreName(diff);
    fxText(nm+'!',diff<0||p.strokes===1?'':'alt',p.strokes===1?'전설의 한 방!':`${p.strokes}타로 홀아웃`);
    burst(pin(),THEME.fx.hole[0],40);burst(pin(),THEME.fx.hole[1],30);haptic('hole');
    msg=`${p.name} — ${nm} (${p.strokes}타)`;hold=1900;
  }else if(res==='water'||res==='ob'){
    p.strokes++;
    haptic('bad');
    fxText(res==='ob'?'OB!':'퐁당!','bad',res==='ob'?'1벌타 · 친 자리에서 다시':'페널티 구역 · 1벌타');
    if(res==='water')burst(s.roll.end,THEME.fx.water,28);
    p.pos={...start};
    msg=res==='ob'?'OB(아웃 오브 바운즈): 1벌타 후 원래 자리에서 다시 쳐요.':'물에 빠졌어요. 1벌타 후 원래 자리에서 다시 쳐요.';
    hold=1900;
  }else{
    p.pos={...s.roll.end};p.lie=surface(p.pos);
    const d=dist(p.pos,pin());
    if(c.putter)msg=`${total.toFixed(1)}m 굴러감 · 남은 거리 ${fmtD(d)}`;
    else msg=`${LIE[p.lie]} · 캐리 ${Math.round(s.carry)}m / 총 ${Math.round(total)}m · 남은 ${fmtD(d)}`;
    if(p.lie==='green'&&!c.putter)msg='그린 온! · 남은 거리 '+fmtD(d);
  }
  if(!p.done&&p.strokes>=G.course.par*2){p.done=true;p.picked=true;msg=`${p.name} — 더블파(양파)로 홀 종료`;hold=1800}
  toast(msg,hold);
  updateHUD();
  const P=G.players,N=NET.play,O=G.online;setTimeout(()=>{if(O){if(G.online&&NET.play===N)netAfterShot()}else if(G.players===P)nextTurn()},hold+150);
}
function nextTurn(){
  G.oi++;
  if(G.oi>=G.order.length)endRound();
  else beginTurn(false);
}
function endRound(){
  if(G.players.every(p=>p.done)){endHole();return}
  const changed=Math.random()<.4;
  const old={...G.wind};
  if(changed){rollWind();toast(`🍃 바람이 바뀌었어요! ${old.spd.toFixed(1)} → ${G.wind.spd.toFixed(1)} m/s`,1500);G.windFlash=1}
  else toast('🍃 바람 유지',900);
  setTimeout(()=>startRound(false),changed?700:350);
}
function scoreName(d){return({'-3':'알바트로스','-2':'이글','-1':'버디','0':'파','1':'보기','2':'더블 보기','3':'트리플 보기'})[d]||(d<0?`${d}`:`+${d}`)}
function endHole(){
  G.phase='idle';
  G.players.forEach(p=>p.scores.push(p.strokes));
  const prev=G.honor.slice();
  G.honor=prev.slice().sort((a,b)=>G.players[a].strokes-G.players[b].strokes);
  if(G.stage&&G.hi>=G.stage.holes-1){setTimeout(showStageResult,1100);return}
  setTimeout(()=>showCard(false),1100);
}
function showCard(peek){
  if(G.training){const T=G.training,D=DRILLS[T.type];
    $('#cardTitle').textContent=D.name;$('#cardTbl').innerHTML='';$('#cardHint').innerHTML=`점수 기준: ${D.goal}`;
    $('#cardRes').innerHTML=T.pts.map((x,i)=>`<div class="res-line"><b>${i+1}번째 샷</b><span class="tag">${x}점</span></div>`).join('')||'<div class="res-line"><b>아직 친 샷이 없어요</b></div>';
    $('#cardNext').style.display='none';$('#cardClose').style.display=$('#cardQuit').style.display='block';$('#card').classList.add('on');return}
  const last=G.hi>=G.setup.holes-1||(!!G.online&&NET.s.phase==='over');
  const C=G.course;
  $('#cardTitle').textContent=peek?'스코어카드':(last?'최종 결과':`HOLE ${G.hi+1} 결과`);
  let res='';
  if(!peek){
    const rows=G.players.map((p,i)=>({p,i,tot:p.scores.reduce((a,b)=>a+b,0)}));
    if(last){
      rows.sort((a,b)=>(a.p.left?1:0)-(b.p.left?1:0)||a.tot-b.tot);
      const parTot=n=>G.parHist.slice(0,n).reduce((a,b)=>a+b,0);
      res=rows.map((r,k)=>`<div class="res-line"><span style="font-family:'Black Han Sans';width:22px">${k+1}</span><span class="dot" style="background:${r.p.color}"></span><b>${esc(r.p.name)}</b><span class="tag">${r.p.left?'기권':r.p.scores.length?`${r.tot}타 (${fmtPar(r.tot-parTot(r.p.scores.length))})`:'-'}</span></div>`).join('');
    }else{
      res=rows.filter(r=>!r.p.left).map(r=>{const s=r.p.strokes,d=s-C.par;const nm=r.p.picked?'더블파':(s===1?'홀인원':scoreName(d));return`<div class="res-line"><span class="dot" style="background:${r.p.color}"></span><b>${esc(r.p.name)}</b><span style="color:#6b7a70;font-size:12px">${s}타</span><span class="tag">${nm}</span></div>`}).join('');
    }
  }
  if(last&&!peek&&G.online&&NET.reward&&NET.reward.gold)res+=`<div class="srcoin">+${NET.reward.gold} 🪙<small>${NET.reward.holes}홀 완주${NET.reward.win?` · 1등 보너스 ×${MULTI_WIN}`:''}</small></div>`;
  $('#cardRes').innerHTML=res;
  const pars=G.parHist.slice(0,G.hi+1);
  let h='<tr><th class="l">홀</th>'+pars.map((_,i)=>`<th>${i+1}</th>`).join('')+'<th>합계</th></tr>';
  h+='<tr><td class="l" style="color:#6b7a70">PAR</td>'+pars.map(x=>`<td style="color:#6b7a70">${x}</td>`).join('')+`<td style="color:#6b7a70">${pars.reduce((a,b)=>a+b,0)}</td></tr>`;
  G.players.forEach(p=>{
    h+=`<tr><td class="l"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${p.color};box-shadow:0 0 0 1px #0003;margin-right:4px"></span>${esc(p.name)}</td>`;
    pars.forEach((pr,i)=>{const s=p.scores[i];if(s==null){h+='<td>-</td>';return}const cl=s<pr?'sc-under':s>pr?'sc-over':'';h+=`<td class="${cl}">${s}</td>`});
    const tot=p.scores.reduce((a,b)=>a+b,0),pt=pars.slice(0,p.scores.length).reduce((a,b)=>a+b,0);
    h+=`<td><b>${tot||'-'}</b>${p.scores.length?` <small style="color:#6b7a70">${fmtPar(tot-pt)}</small>`:''}</td></tr>`;
  });
  $('#cardTbl').innerHTML=h;
  $('#cardHint').innerHTML=peek?'':(last?'💡 <b>스코어 용어</b> — 파보다 1타 적으면 버디, 2타 이글, 3타 알바트로스. 1타 많으면 보기, 2타 더블 보기.':(G.players.length>1?'💡 다음 홀은 이번 홀 성적이 가장 좋은 사람이 먼저 쳐요. 이걸 <b>아너(Honor)</b>라고 해요.':'💡 파(Par)는 그 홀을 끝내는 기준 타수예요.'));
  $('#cardNext').style.display=peek?'none':'block';
  $('#cardNext').disabled=false;$('#cardNext').textContent=last?'처음으로':'다음 홀';
  $('#cardClose').style.display=peek?'block':'none';$('#cardQuit').style.display=peek?'block':'none';
  $('#card').classList.add('on');
}
G.parHist=[];
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])}
const fmtPar=d=>d===0?'E':(d>0?'+'+d:''+d);
const fmtD=d=>d<10?d.toFixed(1)+'m':Math.round(d)+'m';

