/* ================== 셋업 ================== */
function seg(id,cb){$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;[...$(id).children].forEach(x=>x.classList.toggle('on',x===b));cb(b.dataset.v)})}
function renderNames(){const n=G.setup.count;const cur=[...document.querySelectorAll('#names input')].map(i=>i.value);$('#names').innerHTML=Array.from({length:n},(_,i)=>`<input maxlength="8" value="${esc(cur[i]||G.setup.names[i]||`플레이어${i+1}`)}" data-i="${i}">`).join('')}
$('#names').addEventListener('input',e=>{if(e.target.dataset.i!=null)G.setup.names[+e.target.dataset.i]=e.target.value});
seg('#segCount',v=>{G.setup.count=+v;renderNames()});
seg('#segHoles',v=>G.setup.holes=+v);
G.setup.names=['플레이어1','플레이어2','플레이어3','플레이어4'];
$('#startBtn').addEventListener('click',()=>{G.parHist=[];G.stage=null;G.setup.holes=+$('#segHoles .on').dataset.v;startGame()});
seg('#segClub',v=>G.setup.ownClub=v==='own');
/* ── 화면 전환 ── */
const MODALS=['home','stages','stageInfo','stageRes','growth','train','trainRes','online','lobby','setup','card','book'];
function closeModals(){MODALS.forEach(id=>$('#'+id).classList.remove('on'))}
function showModal(id){closeModals();$('#'+id).classList.add('on')}
function refreshCoins(){const c=SAVE.coins.toLocaleString();$('#coinTxt').textContent=c;$('#coinTxt2').textContent=c;
  const cleared=Object.values(SAVE.stars).filter(x=>x>0).length,stars=Object.values(SAVE.stars).reduce((a,b)=>a+b,0);$('#progTxt').textContent=`스테이지 ${cleared}/${STAGE_COUNT} · ★${stars}`}
function goHome(){netLeave();G.phase='idle';G.stage=null;G.training=null;refreshCoins();showModal('home')}
let curCh=1;
function openStages(ch){
  if(!ch){ch=1;for(let n=1;n<=STAGE_COUNT;n++)if(stageUnlocked(n))ch=Math.ceil(n/10)}
  curCh=ch;refreshCoins();
  $('#chTabs').innerHTML=CHAPTERS.map((c,k)=>`<button data-c="${k+1}" class="${k+1===ch?'on':''}">${k+1}. ${c.name}</button>`).join('');
  $('#chDesc').textContent=CHAPTERS[ch-1].desc;
  let nextN=0;for(let n=1;n<=STAGE_COUNT;n++)if(stageUnlocked(n)&&!SAVE.stars[n]){nextN=n;break}
  let h='';for(let n=(ch-1)*10+1;n<=ch*10;n++){const st=SAVE.stars[n]||0,lock=!stageUnlocked(n),d=stageDef(n);
    h+=`<button class="scell ${lock?'lock':st?'clear':''} ${n===nextN?'next':''}" data-n="${n}" ${lock?'disabled':''}><b>${lock?'🔒':n}</b><span class="st">${lock?'':'★'.repeat(st)+'☆'.repeat(3-st)}</span><span class="rw">🪙${d.base}</span></button>`}
  $('#sgrid').innerHTML=h;showModal('stages');
}
$('#chTabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b)openStages(+b.dataset.c)});
$('#sgrid').addEventListener('click',e=>{const b=e.target.closest('.scell');if(b&&!b.disabled)openStageInfo(+b.dataset.n)});
let pickN=1;
function openStageInfo(n){
  pickN=n;const d=stageDef(n),st=SAVE.stars[n]||0,parT=d.pars.reduce((a,b)=>a+b,0);
  $('#siTitle').textContent=`STAGE ${n}`;
  $('#siTheme').innerHTML=`<b>${esc(d.title)}</b>${esc(d.tip)}`;
  $('#siInfo').innerHTML=`<div>코스<b>${d.holes}홀 · PAR ${parT}</b></div><div>바람<b>${d.wmax<1?'거의 없음':`${d.wmin.toFixed(0)}~${d.wmax.toFixed(0)} m/s`}</b></div>
    <div>클리어 조건<b>${parT+d.allow}타 이내 (${fmtPar(d.allow)})</b></div><div>보상<b>🪙 ${d.base}${st?'':' ×2 첫 클리어'}</b>${partTag(d.part,st?'1~3':'2~6')}</div>
    <div style="grid-column:1/-1">내 기록<b>${st?'★'.repeat(st)+'☆'.repeat(3-st):'아직 클리어 전'}</b></div>`;
  showModal('stageInfo');
}
// 이미 깬 스테이지는 다시 할 때마다 코스 모양이 새로 나와요(난이도 조건은 그대로)
function stageForPlay(n){const d=stageDef(n);if(SAVE.stars[n])d.seed=Math.floor(Math.random()*2**31);return d}
$('#siStart').addEventListener('click',()=>{G.stage=stageForPlay(pickN);G.parHist=[];startGame()});
function showStageResult(){
  const d=G.stage,p=G.players[0],tot=p.scores.reduce((a,b)=>a+b,0),parT=d.pars.reduce((a,b)=>a+b,0),diff=tot-parT;
  const clear=diff<=d.allow,stars=clear?(diff<=-1?3:diff<=0?2:1):0,prev=SAVE.stars[d.n]||0,first=clear&&!prev;
  const coins=clear?Math.round(d.base*(1+.3*(stars-1))*(first?2:1)):0;
  const parts=clear?stars*(first?2:1):0;
  if(clear){SAVE.coins+=coins;addParts(d.part,parts);SAVE.stars[d.n]=Math.max(prev,stars);saveGame()}
  $('#srTitle').textContent=clear?(stars===3?'PERFECT!':'STAGE CLEAR!'):'아쉬워요!';
  $('#srStars').innerHTML=[1,2,3].map(k=>`<span class="${k<=stars?'on':''}" style="animation-delay:${k*.18}s">★</span>`).join('');
  $('#srLine').innerHTML=`${tot}타 (${fmtPar(diff)}) · 클리어 조건 ${parT+d.allow}타 이내${stars>prev&&prev?' · 별 기록 갱신!':''}`;
  $('#srCoin').innerHTML=clear?`+${coins} 🪙 ${partTag(d.part,'+'+parts)}<small>${first?'첫 클리어 보너스 ×2':'다시 하기 보상'} · 보유 ${SAVE.coins.toLocaleString()}</small>`:`<small>${parT+d.allow}타 이내로 끝내면 클리어예요. 다시 도전해요!</small>`;
  const pars=d.pars;let h='<tr><th class="l">홀</th>'+pars.map((_,i)=>`<th>${i+1}</th>`).join('')+'<th>합계</th></tr>';
  h+='<tr><td class="l" style="color:#6b7a70">PAR</td>'+pars.map(x=>`<td style="color:#6b7a70">${x}</td>`).join('')+`<td style="color:#6b7a70">${parT}</td></tr>`;
  h+='<tr><td class="l">나</td>'+pars.map((pr,i)=>{const s=p.scores[i];return`<td class="${s<pr?'sc-under':s>pr?'sc-over':''}">${s}</td>`}).join('')+`<td><b>${tot}</b></td></tr>`;
  $('#srTbl').innerHTML=h;
  const hasNext=clear&&d.n<STAGE_COUNT;$('#srNext').style.display=hasNext?'block':'none';
  G.phase='idle';showModal('stageRes');
}
$('#srNext').addEventListener('click',()=>openStageInfo(G.stage.n+1));
$('#srRetry').addEventListener('click',()=>{const n=G.stage.n;G.stage=stageForPlay(n);G.parHist=[];startGame()});
$('#srList').addEventListener('click',()=>openStages(G.stage?G.stage.ch:undefined));
$('#soloBtn').addEventListener('click',()=>openStages());
$('#multiBtn').addEventListener('click',()=>openOnline());
$('#clubBtn').addEventListener('click',()=>openClubs());
$('#trainBtn').addEventListener('click',()=>openTrain());
/* ── 클럽 성장 ── */
function openClubs(){
  $('#coinTxt3').textContent=SAVE.coins.toLocaleString();
  $('#partBar').innerHTML=Object.keys(PARTS).map(t=>partTag(t,SAVE.parts[t]||0)).join('');
  $('#clubList').innerHTML=CLUBS.map(c=>{
    const lv=myLv(c.id),g=gradeOf(lv),u=upCost(c.id),z=x=>(zoneOf(x)*100).toFixed(1);
    let btn='<button class="up max" disabled>최고 레벨</button>';
    if(u){const noG=SAVE.coins<u.gold,noP=(SAVE.parts[u.type]||0)<u.parts;
      btn=noP?`<button class="up go" data-train="${u.type}">조각 모으기<small>${SAVE.parts[u.type]||0}/${u.parts}개</small></button>`
        :`<button class="up ${u.parts?'grade':''}" data-id="${c.id}" ${noG?'disabled':''}>${u.parts?'등급업':'레벨업'}<small>🪙 ${u.gold}${u.parts?` · 조각 ${u.parts}`:''}</small></button>`}
    return`<div class="crow g${g}"><div class="cid"><b>${c.id}</b><i class="g${g}">${GRADES[g].name}</i></div>
      <div class="cinfo"><b>${c.name} <em>Lv${lv}</em></b><div class="lvbar">${Array.from({length:MAX_LV},(_,k)=>`<span class="${k<lv?'on':''} ${k===3||k===6?'gate':''}"></span>`).join('')}</div>
      <small>퍼펙트존 ${z(lv)}%${u?` → ${z(lv+1)}%`:''}</small></div>${btn}</div>`}).join('');
  showModal('growth');
}
$('#clubList').addEventListener('click',e=>{
  const b=e.target.closest('.up');if(!b||b.disabled)return;
  if(b.dataset.train)return openTrain();
  const id=b.dataset.id,g0=gradeOf(myLv(id));
  if(!upgradeClub(id))return;
  const top=$('#growth .sheet').scrollTop,lv=myLv(id),g=gradeOf(lv);
  haptic('crit');openClubs();$('#growth .sheet').scrollTop=top;
  $('#clubMsg').textContent=g>g0?`${id} ${GRADES[g].name} 등급! 흔들림 -${g*10}%, 바람 영향 -${g*5}%`:`${id} Lv${lv}! 퍼펙트존이 넓어졌어요`;
});
/* ── 클럽 훈련 ── */
function openTrain(){
  G.phase='idle';G.training=null;
  $('#trainList').innerHTML=Object.entries(DRILLS).map(([t,D])=>`<button class="tcard ${todayBonus(t)?'today':''}" data-t="${t}">
    <span class="tt"><b>${D.name}</b>${todayBonus(t)?'<i>오늘의 훈련 ×2</i>':''}</span><small>${D.desc}</small>
    <span class="tb">${partTag(t,SAVE.parts[t]||0)}<em>최고 ${SAVE.best[t]||0}/${DRILL_SHOTS*3}점</em></span></button>`).join('');
  showModal('train');
}
$('#trainList').addEventListener('click',e=>{const b=e.target.closest('.tcard');if(b)startTraining(b.dataset.t)});
function showTrainResult(){
  const T=G.training,t=T.type,tot=T.pts.reduce((a,b)=>a+b,0),bonus=tot&&todayBonus(t)?2:1,parts=Math.ceil(tot/2)*bonus,gold=tot*DRILL_GOLD*bonus,rec=tot>(SAVE.best[t]||0);
  SAVE.coins+=gold;addParts(t,parts);if(rec)SAVE.best[t]=tot;if(bonus>1)SAVE.dailyDone=dayNo();saveGame();
  $('#trTitle').textContent=DRILLS[t].name;
  $('#trScore').innerHTML=`${tot}<small>/ ${DRILL_SHOTS*3}점${rec?' · 최고 기록!':''}</small>`;
  $('#trShots').innerHTML=T.pts.map((x,i)=>`<div class="p${x}"><small>${i+1}번</small><b>${x}</b></div>`).join('');
  $('#trReward').innerHTML=tot?`+${gold} 🪙 ${partTag(t,'+'+parts)}${bonus>1?'<small>오늘의 훈련 보상 2배</small>':''}`:'<small>이번엔 점수가 없어요. 바람과 거리를 다시 보고 도전해요!</small>';
  T.over=true;G.phase='idle';showModal('trainRes');
}
$('#trRetry').addEventListener('click',()=>startTraining(G.training.type));
$('#trList').addEventListener('click',()=>openTrain());
$('#trClubs').addEventListener('click',()=>{G.training=null;openClubs()});
document.querySelectorAll('.sheethead .back').forEach(b=>b.addEventListener('click',()=>{const g=b.dataset.go;if(g==='home')goHome();else if(g==='online')openOnline();else if(g==='stages')openStages(curCh)}));
$('#cardQuit').addEventListener('click',()=>{$('#card').classList.remove('on');goHome()});
refreshCoins();
$('#bookBtn').addEventListener('click',()=>$('#book').classList.add('on'));
document.querySelectorAll('.legal a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();openPage(a.dataset.page)}));
// 안드로이드 뒤로가기: 지도·도감·스코어카드 닫기 → 하위 화면은 이전 화면 → 게임 중이면 두 번 눌러 처음 화면 → 처음 화면이면 앱 종료
if(NATIVE&&NATIVE.App){let lastBack=0;NATIVE.App.addListener('backButton',()=>{
  if($('#mapView').classList.contains('on'))return toggleMap(false);
  if($('#book').classList.contains('on'))return $('#book').classList.remove('on');
  if($('#card').classList.contains('on')&&$('#cardClose').style.display!=='none')return $('#card').classList.remove('on');
  if($('#stageInfo').classList.contains('on'))return showModal('stages');
  if($('#stages').classList.contains('on')||['online','growth','train'].some(id=>$('#'+id).classList.contains('on')))return goHome();
  if($('#setup').classList.contains('on'))return openOnline();
  if($('#lobby').classList.contains('on')){netLeave();return openOnline()}
  if($('#trainRes').classList.contains('on'))return openTrain();
  if($('#stageRes').classList.contains('on'))return openStages();
  if($('#home').classList.contains('on'))return NATIVE.App.exitApp();
  const now=Date.now();if(now-lastBack<1800)return goHome();
  lastBack=now;toast('한 번 더 누르면 처음 화면으로 가요',1600);
})}
$('#bookClose').addEventListener('click',()=>$('#book').classList.remove('on'));
$('#menuBtn').addEventListener('click',()=>{if(G.course)showCard(true)});
$('#cardClose').addEventListener('click',()=>$('#card').classList.remove('on'));
$('#cardNext').addEventListener('click',()=>{
  $('#card').classList.remove('on');
  if(G.online){$('#card').classList.add('on');netCardNext();return}
  if(G.hi>=G.setup.holes-1){goHome();return}
  G.hi++;startHole();
});
$('#bookTbl').innerHTML='<tr><th class="l">클럽</th><th>로프트</th><th>최대</th><th>바람</th><th class="l">용도</th></tr>'+CLUBS.map(c=>`<tr><td class="l"><b>${c.id}</b> ${c.name}</td><td>${c.loft}°</td><td>${c.putter?'~30m':c.max+'m'}</td><td>${c.putter?'-':'●'.repeat(Math.round(c.wind*4-2))}</td><td class="l">${c.use}</td></tr>`).join('');

/* 배경용 데모 코스 */
G.course=genCourse(0);G.players=[{name:'',color:'#ffffff',scores:[],strokes:0,pos:{x:0,y:0},lie:'tee',done:false}];G.order=[0];G.oi=0;
G.aim=angleTo(G.course.tee,G.course.pin);G.club=0;buildScene();setGolferColor('#ffffff');
resize();requestAnimationFrame(loop);
