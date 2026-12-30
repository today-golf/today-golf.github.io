/* ================== UI ================== */
function renderClubs(){
  const p=cur();
  $('#clubs').innerHTML=CLUBS.map((c,i)=>{
    const dis=(i===0&&p.lie!=='tee')||(G.training&&PART_OF[c.id]!==G.training.type),lv=clubLv(c);
    return`<button class="club ${i===G.club?'sel':''} ${dis?'dis':''}" data-i="${i}"><b>${c.id}</b><small>${c.name.replace(' ','')}</small><em>${c.putter?'~30m':c.max+'m'}</em><i class="g${gradeOf(lv)}">Lv${lv}</i></button>`}).join('');
  const el=$('#clubs .sel'),bx=$('#clubs');if(el)bx.scrollTo({left:el.offsetLeft-bx.clientWidth/2+el.offsetWidth/2,behavior:'smooth'});
}
$('#clubs').addEventListener('click',e=>{
  const b=e.target.closest('.club');if(!b||(G.training&&b.classList.contains('dis'))||G.phase!=='aim')return;
  G.club=+b.dataset.i;
  if(!G.aimTouched)G.aim=defaultAim(cur(),CLUBS[G.club]);
  if(CLUBS[G.club].putter)G.imp={h:0,v:0};
  renderClubs();drawImpact();refreshNeed();updateTip();
});
function updateHUD(){
  const C=G.course,p=cur();
  $('#hTxt').textContent=G.stage?`STAGE ${G.stage.n}${G.stage.holes>1?` · ${G.hi+1}/${G.stage.holes}`:''}`:`HOLE ${G.hi+1}/${G.setup.holes}`;
  $('#parTxt').textContent=`PAR ${C.par} · ${Math.round(dist(C.tee,C.pin))}m`;
  if(p){$('#whoDot').style.background=p.color;$('#whoTxt').textContent=p.name;$('#strokeTxt').textContent=`${p.strokes+1}번째 샷`}
  if(G.training){const T=G.training;$('#hTxt').textContent=`훈련 ${Math.min(T.k+1,DRILL_SHOTS)}/${DRILL_SHOTS}`;$('#parTxt').textContent=DRILLS[T.type].name;$('#whoTxt').textContent=`${T.pts.reduce((a,b)=>a+b,0)}점`;$('#strokeTxt').textContent=`최대 ${DRILL_SHOTS*3}점`}
  $('#wSpd').textContent=G.wind.spd.toFixed(1)+' m/s';
  if(G.players.length>1){
    $('#plist').innerHTML=G.players.map((q,i)=>{const tot=q.scores.reduce((a,b)=>a+b,0);const pt=G.parHist.slice(0,q.scores.length).reduce((a,b)=>a+b,0);
      return`<div class="pchip ${q===p?'cur':''} ${q.done?'done':''} ${q.left?'out':''}"><span class="dot" style="background:${q.color}"></span>${esc(q.name)} <span style="opacity:.8">${q.left?'기권':q.on===false?'끊김':q.done?'✓':q.strokes+'타'}</span><span style="opacity:.6">${q.scores.length?fmtPar(tot-pt):''}</span></div>`}).join('');
  }
}
function updateInfo(){
  const p=cur(),c=CLUBS[G.club],d=dist(p.pos,pin());
  $('#dTxt').textContent=fmtD(d);
  $('#lieTxt').textContent=LIE[p.lie];
  const pr=G.pred;
  $('#expTxt').textContent=pr?(pr.putt?fmtD(pr.len):`${Math.round(pr.carry)}+${Math.round(pr.rollDist)}m`):'-';
  const off=normAng(G.aim-angleTo(p.pos,pin()))*180/Math.PI;
  $('#aimTxt').textContent=Math.abs(off)<.15?'핀 정면':`${off<0?'좌':'우'} ${Math.abs(off).toFixed(1)}°`;
  const {along,cross}=windRel(G.aim);
  const parts=[];
  if(Math.abs(along)>=.3)parts.push((along>0?'뒷바람 ':'맞바람 ')+Math.abs(along).toFixed(1));
  if(Math.abs(cross)>=.3)parts.push((cross>0?'→':'←')+Math.abs(cross).toFixed(1));
  $('#wRel').textContent=c.putter?'퍼팅엔 영향 없음':(parts.join(' · ')||'거의 무풍');
}
function updateTip(){
  const p=cur(),c=CLUBS[G.club],d=dist(p.pos,pin());const {along,cross}=windRel(G.aim);
  const T=[];
  if(c.putter&&p.lie==='green')T.push(`<b>퍼팅</b> — 그린에는 경사가 있어요(화살표). 공은 낮은 쪽으로 휘니까 높은 쪽을 보고 겨냥하세요. 이걸 <b>브레이크</b>라고 해요.`);
  if(p.lie==='bunker')T.push(c.id==='SW'?`<b>벙커</b> — 샌드웨지는 넓은 바닥(바운스)으로 모래를 튕겨내서 벙커에서 가장 잘 빠져나와요.`:`<b>벙커</b> — ${c.name}로는 거리가 크게 줄고 방향이 흔들려요. 정석은 <b>샌드웨지(SW)</b>!`);
  if(p.lie==='rough')T.push(`<b>러프</b> — 긴 풀이 클럽을 감아서 거리 15% 감소, 방향도 흔들려요. 무리하지 말고 페어웨이로!`);
  if(c.id==='1W'&&p.lie!=='tee')T.push(`<b>드라이버</b>는 티에 올려놓고 치도록 만든 클럽이에요. 바닥에 놓인 공을 치면 정확도가 크게 떨어져요.`);
  if(!c.putter&&along<=-2.5)T.push(`<b>맞바람 ${(-along).toFixed(1)}m/s</b> — 맞바람은 뒷바람보다 거리에 더 큰 영향을 줘요. 보통 <b>한 클럽 길게</b> 잡아요.`);
  if(!c.putter&&along>=2.5)T.push(`<b>뒷바람 ${along.toFixed(1)}m/s</b> — 공이 더 멀리 가요. <b>한 클럽 짧게</b> 잡거나 힘을 줄여보세요.`);
  if(!c.putter&&Math.abs(cross)>=2.5)T.push(`<b>옆바람</b> — 바람이 ${cross>0?'오른쪽':'왼쪽'}으로 불어요. 바람이 불어오는 ${cross>0?'왼쪽':'오른쪽'}을 보고 쳐서 바람에 태워 보내요.`);
  if(!c.putter&&c.loft>=45&&G.wind.spd>=3)T.push(`<b>${c.name}</b>(로프트 ${c.loft}°)는 공이 높이 떠서 바람을 많이 타요. 공 윗부분을 치면 낮게 깔려 바람을 덜 타요.`);
  if(p.lie==='tee'&&G.course.par===3)T.push(`<b>파3</b>는 티샷으로 바로 그린을 노리는 홀이에요. 드라이버 대신 거리에 맞는 아이언을 골라요.`);
  if(p.lie==='tee'&&G.course.par>3)T.push(`<b>파${G.course.par}</b> — 티샷은 거리보다 <b>페어웨이에 안착</b>시키는 게 중요해요. 그래야 다음 샷이 편해요.`);
  if(G.course.waters.length&&d>40)T.push(`<b>페널티 구역</b>(물)에 빠지면 1벌타. 파란 구역을 피해서 공략 경로를 정해보세요.`);
  const gen=[`<b>거리 말뚝</b> — 코스 위 파랑 200m · 흰색 150m · 빨강 100m 표시는 그린 중앙까지의 거리예요.`,
    `<b>캐리</b>는 공이 날아간 거리, <b>런</b>은 떨어진 뒤 굴러간 거리예요. 로프트가 작을수록 런이 길어요.`,
    G.players.length>1?`같이 칠 때는 <b>홀에서 먼 사람부터</b> 쳐요. 첫 티샷은 직전 홀 성적 순(아너).`:`<b>파(Par)</b>보다 1타 적으면 버디, 1타 많으면 보기예요.`];
  const pick=T.length?T[0]:gen[Math.floor((G.genTip||0)*gen.length)];
  $('#tip').innerHTML='💡 '+pick;
}
let toastT;function toast(m,ms=1400){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),ms)}
let banT;function banner(a,b,ms=1200,col){$('#bTitle').textContent=a;$('#bTitle').style.color=col||'#fff';$('#bSub').textContent=b;const e=$('#banner');e.classList.add('on');clearTimeout(banT);banT=setTimeout(()=>e.classList.remove('on'),ms)}
function fxText(t,cls,sub){const e=$('#fxText');e.className='';void e.offsetWidth;e.textContent=t;e.className='go '+(cls||'');const s=$('#fxSub');s.className='';void s.offsetWidth;s.textContent=sub||'';s.className='go'}
function burst(p,col,n){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=40+Math.random()*120;G.fx.push({wx:p.x,wy:p.y,x:0,y:0,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,life:1,col})}}

/* 바람 나침반 */
function drawWind(){
  const cv=$('#windC'),x=cv.getContext('2d'),W=cv.width,c=W/2;
  x.clearRect(0,0,W,W);
  x.fillStyle=THEME.wind.dial;x.beginPath();x.arc(c,c,c-3,0,7);x.fill();
  x.strokeStyle=G.windFlash>0?`rgba(255,210,63,${.4+G.windFlash*.6})`:'#ffffff40';x.lineWidth=4;x.stroke();
  x.fillStyle='#ffffff60';for(let i=0;i<8;i++){const a=i*Math.PI/4;x.beginPath();x.arc(c+Math.sin(a)*(c-12),c-Math.cos(a)*(c-12),2.5,0,7);x.fill()}
  x.fillStyle='#ffffffaa';x.font='bold 15px sans-serif';x.textAlign='center';x.fillText('▲',c,19);
  const sp=G.wind.spd,col=sp<3?THEME.wind.calm:sp<6?THEME.wind.mid:THEME.wind.strong;
  if(sp<.3){x.fillStyle='#fff';x.font='bold 16px sans-serif';x.fillText('무풍',c,c+6);return}
  x.save();x.translate(c,c);x.rotate(G.wind.dir);
  const len=16+sp*2.6;
  x.strokeStyle=col;x.fillStyle=col;x.lineWidth=7;x.lineCap='round';
  x.beginPath();x.moveTo(0,len*.7);x.lineTo(0,-len*.55);x.stroke();
  x.beginPath();x.moveTo(0,-len*.55-14);x.lineTo(-12,-len*.55+4);x.lineTo(12,-len*.55+4);x.closePath();x.fill();
  x.restore();
}

/* 타점 */
function drawImpact(){
  const cv=$('#impC'),x=cv.getContext('2d'),W=cv.width,c=W/2,r=c-6,put=CLUBS[G.club].putter;
  x.clearRect(0,0,W,W);
  const g=x.createRadialGradient(c-r*.35,c-r*.4,r*.1,c,c,r);g.addColorStop(0,'#fff');g.addColorStop(1,'#cfd4d0');
  x.fillStyle=g;x.beginPath();x.arc(c,c,r,0,7);x.fill();x.strokeStyle='#9aa39d';x.lineWidth=2;x.stroke();
  x.fillStyle='#00000012';for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const px=c+i*12+(j%2?6:0),py=c+j*11;if(Math.hypot(px-c,py-c)<r-6){x.beginPath();x.arc(px,py,3,0,7);x.fill()}}
  x.strokeStyle='#00000030';x.lineWidth=1.5;x.setLineDash([4,4]);x.beginPath();x.moveTo(c-r,c);x.lineTo(c+r,c);x.moveTo(c,c-r);x.lineTo(c,c+r);x.stroke();x.setLineDash([]);
  if(put){x.fillStyle='#00000055';x.fillRect(0,0,W,W)}
  const px=c+G.imp.h*r*.85,py=c-G.imp.v*r*.85;
  x.fillStyle=THEME.impactDot;x.beginPath();x.arc(px,py,9,0,7);x.fill();x.strokeStyle='#fff';x.lineWidth=3;x.stroke();
  const {h,v}=G.imp;let t=[];
  if(put)t=['퍼터: 정타'];
  else{
    if(v>.25)t.push('낮게·런↑');else if(v<-.25)t.push('높게·바람↑');
    if(h>.25)t.push('드로우↰');else if(h<-.25)t.push('페이드↱');
    if(!t.length)t.push('정타');
  }
  $('#impTxt').textContent=t.join(' · ');
}
(function(){
  const cv=$('#impC');let dn=false;
  const set=e=>{if(G.phase!=='aim'||CLUBS[G.club].putter)return;const r=cv.getBoundingClientRect();let h=((e.clientX-r.left)/r.width-.5)*2/.78,v=-((e.clientY-r.top)/r.height-.5)*2/.78;const l=Math.hypot(h,v);if(l>1){h/=l;v/=l}
    if(Math.hypot(h,v)<.15){h=0;v=0}G.imp={h,v};drawImpact();refreshNeed();updateTip()};
  cv.addEventListener('pointerdown',e=>{dn=true;cv.setPointerCapture(e.pointerId);set(e)});
  cv.addEventListener('pointermove',e=>{if(dn)set(e)});
  cv.addEventListener('pointerup',()=>dn=false);
})();

/* 조준 */
function nudgeAim(s){if(G.phase!=='aim')return;const st=CLUBS[G.club].putter?.15:.4;G.aim+=s*st*Math.PI/180;G.aimTouched=true;G.pred=predict(cur(),CLUBS[G.club]);updateInfo()}
function holdBtn(el,fn){let t1,t2;const go=e=>{e.preventDefault();fn();t1=setTimeout(()=>{t2=setInterval(fn,45)},300)};const end=()=>{if(t1||t2){clearTimeout(t1);clearInterval(t2);t1=t2=0;if(G.phase==='aim')updateTip()}};el.addEventListener('pointerdown',go);['pointerup','pointerleave','pointercancel'].forEach(k=>el.addEventListener(k,end))}
holdBtn($('#aimL'),()=>nudgeAim(-1));holdBtn($('#aimR'),()=>nudgeAim(1));

