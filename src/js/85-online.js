/* ================== 온라인 같이하기 ==================
   서버(worker/)가 차례·바람·타수·제한 시간을 정하고, 샷 계산은 친 사람 화면이 해요.
   다른 사람 화면은 받은 샷을 그대로 보여 줘요. 받은 메시지는 순서대로(큐) 처리해서
   공이 날아가는 동안 온 상태는 공이 멈춘 뒤에 반영돼요. */
const NET={ws:null,code:'',pid:'',s:null,q:[],busy:false,play:0,turn:-1,hole:'',note:0,tries:0,closing:false,endAt:0,retryT:0,pending:null,fresh:false,reward:null};
const ROOM_KEY='todayGolf.room',NAME_KEY='todayGolf.name';
const store={get(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const cleanCode=v=>String(v||'').toUpperCase().replace(/[^A-HJ-NP-Z]/g,'').slice(0,4);
const netSend=m=>{if(NET.ws&&NET.ws.readyState===1)NET.ws.send(JSON.stringify(m))};
const isMyTurn=()=>!G.online||(NET.s&&NET.s.phase==='playing'&&NET.s.seat===NET.s.me);

/* ── 방 만들기 · 들어가기 ── */
function openOnline(code){
  const last=store.get(ROOM_KEY),alive=last&&Date.now()-last.at<15*60e3;
  $('#onName').value=store.get(NAME_KEY)||'';
  if(code)$('#onCode').value=cleanCode(code);
  $('#onResume').style.display=alive&&!code?'block':'none';
  if(alive)$('#onResume').textContent=`하던 방으로 돌아가기 (${last.code})`;
  netMsg(CONF.API_BASE?'':'미리보기 화면에서는 온라인이 안 돼요. 앱에서 할 수 있어요.');
  showModal('online');
}
function netMsg(t){$('#onMsg').textContent=t||''}
function netBusy(b){['#onCreate','#onJoin','#onResume'].forEach(x=>$(x).disabled=b)}
async function createOnlineRoom(){
  if(!CONF.API_BASE)return openOnline();
  netBusy(true);netMsg('방을 만드는 중이에요…');
  try{
    const r=await fetch(CONF.API_BASE+'/api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({holes:+$('#onHoles .on').dataset.v,ownClub:$('#onClub .on').dataset.v==='own'})});
    const d=await r.json();if(!r.ok)throw new Error(d.error);
    joinRoom(d.code);
  }catch(e){netBusy(false);netMsg(e instanceof TypeError||!e.message?'서버에 연결하지 못했어요. 인터넷을 확인해 주세요.':e.message)}
}
function joinRoom(code,pid){
  if(!CONF.API_BASE)return openOnline(code);
  code=cleanCode(code);if(code.length!==4){netBusy(false);return netMsg('방 코드 4글자를 넣어 주세요')}
  const name=$('#onName').value.trim();store.set(NAME_KEY,name);
  const last=store.get(ROOM_KEY);
  netReset();Object.assign(NET,{code,pid:pid||(last&&last.code===code?last.pid:''),closing:false,tries:0});
  netBusy(true);netMsg('방에 들어가는 중이에요…');netConnect();
}
function netReset(){
  clearTimeout(NET.retryT);const w=NET.ws;NET.ws=null;if(w)try{w.close()}catch(e){}
  Object.assign(NET,{s:null,q:[],busy:false,turn:-1,hole:'',note:0,endAt:0,pending:null,fresh:false});NET.play++;
}
function netConnect(){
  const u=CONF.API_BASE.replace(/^http/,'ws')+`/api/rooms/${NET.code}/ws?name=${encodeURIComponent(store.get(NAME_KEY)||'')}&pid=${encodeURIComponent(NET.pid)}`;
  const ws=NET.ws=new WebSocket(u);let fatal='';
  const slow=setTimeout(()=>{if(ws.readyState===0)ws.close()},8000);
  ws.onmessage=e=>{
    if(NET.ws!==ws||e.data==='pong')return;
    const m=JSON.parse(e.data);
    if(m.type==='welcome'){NET.pid=m.pid;NET.tries=0;NET.fresh=true;netBusy(false);netMsg('');$('#netBar').classList.remove('on');store.set(ROOM_KEY,{code:NET.code,pid:m.pid,at:Date.now()})}
    else if(m.type==='error'){if(m.fatal)fatal=m.message;else toast(m.message,1800)}
    else if(m.type==='aim')netAim(m);
    else{if(m.type==='state'){
        // 치는 순간 연결이 끊겨 서버가 못 받은 샷은 다시 이어진 뒤 한 번 더 보낸다
        const again=NET.fresh&&NET.pending&&m.phase==='playing'&&m.seat===m.me&&m.turn===NET.pending.turn;NET.fresh=false;
        if(again)return netSend(NET.pending);
        if(NET.pending&&m.turn!==NET.pending.turn)NET.pending=null;
        m.endAt=Date.now()+m.left;NET.endAt=m.endAt}NET.q.push(m);netPump()}
  };
  ws.onclose=()=>{
    clearTimeout(slow);if(NET.ws!==ws||NET.closing)return;
    NET.ws=null;
    if(fatal){store.set(ROOM_KEY,null);netQuit();openOnline();netBusy(false);netMsg(fatal);return}
    if(!NET.s&&NET.tries>=2){netReset();netBusy(false);netMsg('서버에 연결하지 못했어요. 인터넷을 확인해 주세요.');return}
    if(NET.tries>=30){netQuit();openOnline();netBusy(false);netMsg('연결이 끊겼어요. 인터넷을 확인하고 다시 들어와 주세요.');return}
    if(NET.s)$('#netBar').classList.add('on');
    NET.retryT=setTimeout(netConnect,Math.min(5000,500*2**NET.tries++));
  };
}
setInterval(()=>{if(NET.ws&&NET.ws.readyState===1){NET.ws.send('ping');if(NET.pid)store.set(ROOM_KEY,{code:NET.code,pid:NET.pid,at:Date.now()})}},20000);
/* 앱으로 돌아왔을 때: 연결이 죽었으면 바로 다시 잇는다 */
document.addEventListener('visibilitychange',()=>{if(document.hidden||!NET.s)return;
  if(!NET.ws){clearTimeout(NET.retryT);NET.tries=0;netConnect()}});
/* 화면 정리만 (서버에는 알리지 않음) */
function netQuit(){NET.closing=true;netReset();G.online=null;G.shot=null;G.anim=null;G.phase='idle';$('#netBar').classList.remove('on');$('#turnT').classList.remove('on');$('#gauge').classList.remove('on')}
/* 방에서 아예 나가기 */
function netLeave(){if(!G.online&&!NET.s)return;netSend({type:'leave'});store.set(ROOM_KEY,null);netQuit()}

/* ── 받은 메시지 처리 ── */
function netPump(){
  // 화면을 오래 내려 뒀다 와서 샷이 밀렸으면 마지막 상태로 건너뛴다
  if(NET.q.filter(m=>m.type==='shot').length>1){const last=[...NET.q].reverse().find(m=>m.type==='state');if(last){NET.q=[last];NET.busy=false;NET.play++;G.shot=null;G.anim=null;NET.turn=-1}}
  while(!NET.busy&&NET.q.length){const m=NET.q.shift();if(m.type==='shot')netPlayShot(m);else netApply(m)}
}
function netApply(S){
  const prev=NET.s;NET.s=S;NET.endAt=S.endAt;
  if(S.phase==='lobby'){G.online=null;G.phase='idle';NET.turn=-1;NET.hole='';NET.note=0;$('#turnT').classList.remove('on');renderLobby();if(!$('#lobby').classList.contains('on'))showModal('lobby');return}
  const hole=`${S.seed}/${S.hole}`,newHole=hole!==NET.hole;
  if(newHole){
    G.stage=null;G.training=null;G.started=true;
    G.online={ownClub:S.ownClub,course:{seed:S.seed,pars:S.pars,water:.6}};
    G.hi=S.hole;G.parHist=S.pars.slice(0,S.hole+1);G.setup.holes=S.holes;G.shot=null;G.anim=null;
    G.course=genCourse(S.hole);
  }
  G.players=S.players.map((p,i)=>({name:p.name+(i===S.me?' (나)':''),color:PCOL[i],scores:p.scores,strokes:p.strokes,pos:{x:p.x,y:p.y},lie:p.lie,done:p.done||p.left,picked:p.picked,left:p.left,on:p.on}));
  if(S.seat>=0){G.order=[S.seat];G.oi=0}else if(newHole){G.order=[0];G.oi=0}
  const oldWind=G.wind;G.wind={...S.wind};
  if(newHole){NET.hole=hole;buildScene();closeModals();$('#plist').classList.add('on')}
  if(S.note&&S.note.id>NET.note){NET.note=S.note.id;const n=S.note.name;toast(S.note.kind==='skip'?`${n} — 시간 초과! 1타를 더하고 다음 차례로 가요`:S.note.kind==='out'?`${n} — 세 번 연속 시간 초과로 기권했어요`:`${n} 님이 나갔어요`,2200)}
  if(S.phase==='playing'){
    if(S.turn!==NET.turn){NET.turn=S.turn;$('#gauge').classList.remove('on');
      const mine=S.seat===S.me,p=cur();
      G.shot=null;beginTurn(newHole);
      if(!mine){G.phase='watch';$('#shotBtn').disabled=true}
      if(newHole)banner(`HOLE ${S.hole+1}`,`PAR ${G.course.par} · ${Math.round(dist(G.course.tee,G.course.pin))}m  ·  바람 ${G.wind.spd.toFixed(1)}m/s`,1600);
      else{banner(mine?'내 차례!':p.name,`${p.strokes+1}번째 샷 · 핀까지 ${fmtD(dist(p.pos,pin()))}`,1100,p.color);
        if(oldWind.spd!==S.wind.spd||oldWind.dir!==S.wind.dir){G.windFlash=1;toast(`🍃 바람이 바뀌었어요! ${oldWind.spd.toFixed(1)} → ${S.wind.spd.toFixed(1)} m/s`,1500)}}
      if(mine)haptic('light');
    }else updateHUD();
  }else{
    G.phase='idle';NET.turn=-1;$('#gauge').classList.remove('on');updateHUD();
    if(S.phase==='over')netReward(S);
    if(!prev||prev.phase!==S.phase||newHole||!$('#card').classList.contains('on'))showCard(false);
    netCardBtn();
  }
  netTimer();
}
/* 끝까지 친 사람 보상. 경기(코드+씨앗)마다 한 번만: 다시 연결하거나 앱을 다시 켜도 두 번 받지 않는다 */
function netReward(S){
  const key=`${S.code}/${S.seed}`,me=S.players[S.me];
  if(!me||me.left||NET.reward&&NET.reward.key===key)return;
  NET.reward={key,gold:0};if(SAVE.paid.includes(key))return;
  const sum=p=>p.scores.reduce((a,b)=>a+b,0),holes=me.scores.length;if(!holes)return;
  const win=S.players.every(p=>p.left||sum(p)>=sum(me)),gold=Math.round(holes*MULTI_GOLD*(win?MULTI_WIN:1));
  SAVE.coins+=gold;SAVE.paid=[...SAVE.paid,key].slice(-20);saveGame();
  Object.assign(NET.reward,{gold,win,holes});
}
/* 홀 결과 · 최종 결과의 버튼 */
function netCardBtn(){
  const S=NET.s,b=$('#cardNext');if(!S)return;b.style.display='block';$('#cardClose').style.display='none';$('#cardQuit').style.display='block';
  if(S.phase==='over'){const host=S.host===S.me;b.disabled=!host;b.textContent=host?'한 판 더':'방장이 한 판 더 누르길 기다려요'}
  else{const r=S.ready.includes(S.me);b.disabled=r;b.textContent=r?'다른 사람을 기다려요':'다음 홀'}
}
function netCardNext(){if(NET.s.phase==='over')netSend({type:'again'});else{netSend({type:'ready'});$('#cardNext').disabled=true}}

/* ── 조준 모습 나누기 ── */
let aimSent='',aimAt=0;
function netTick(){ // 매 프레임
  if(!G.online||!isMyTurn()||(G.phase!=='aim'&&G.phase!=='gauge'))return;
  const now=performance.now();if(now-aimAt<150)return;
  const k=G.aim.toFixed(4)+'/'+G.club;if(k===aimSent)return;
  aimSent=k;aimAt=now;netSend({type:'aim',a:G.aim,club:G.club});
}
function netAim(m){if(NET.busy||!NET.s||m.turn!==NET.turn||isMyTurn()||G.phase!=='watch')return;G.aim=m.a;if(G.club!==m.club){G.club=m.club;renderClubs()}updateInfo()}

/* ── 샷 보내기 · 보여 주기 ── */
const r2=v=>Math.round(v*1000)/1000;
function netShot(){ // 내가 멈춘 순간
  const s=G.shot,f=s.flight,all=s.roll.pts,N=Math.min(60,all.length),e=s.roll.end;
  const pts=Array.from({length:N},(_,i)=>all[N===1?0:Math.round(i*(all.length-1)/(N-1))]).map(p=>[r2(p.x),r2(p.y)]);pts[N-1]=[r2(e.x),r2(e.y)];
  const lie=surface(e);
  NET.busy=true;
  NET.pending={type:'shot',turn:NET.turn,club:CLUBS.indexOf(s.club),crit:s.crit,power:s.power,start:[s.start.x,s.start.y],a:s.a,
    fl:f?[f.carry,f.drift,f.curve,f.apex,f.dur]:null,pts,n:all.length,res:s.roll.res,lie:lie==='water'||lie==='ob'?'rough':lie,d:dist(e,pin())};netSend(NET.pending);
}
function netPlayShot(m){ // 다른 사람 샷
  const x=m.shot,c=CLUBS[x.club],start={x:x.start[0],y:x.start[1]},P=x.pts.map(p=>({x:p[0],y:p[1]})),n=Math.min(3000,Math.max(P.length,x.n));
  const pts=n===1||P.length===1?P:Array.from({length:n},(_,i)=>{const t=i*(P.length-1)/(n-1),k=Math.min(P.length-2,Math.floor(t)),f=t-k;return{x:P[k].x+(P[k+1].x-P[k].x)*f,y:P[k].y+(P[k+1].y-P[k].y)*f}});
  const end=P[P.length-1];
  G.order=[m.seat];G.oi=0;G.club=x.club;G.aim=x.a;renderClubs();
  G.shot={club:c,crit:x.crit,power:x.power,start,a:x.a,errDeg:0,carry:x.fl?x.fl[0]:0,roll:{pts,res:x.res,end},
    flight:x.fl?{f:flightPath(start,x.a,x.fl[0],x.fl[1],x.fl[2]),carry:x.fl[0],drift:x.fl[1],curve:x.fl[2],apex:x.fl[3],dur:x.fl[4],land:P[0]}:null};
  NET.busy=true;G.phase='windup';G.swingT=0;
}
function netAfterShot(){NET.busy=false;if(G.phase==='settle'){G.phase='watch';G.shot=null}netPump()}

/* ── 제한 시간 표시 ── */
function netTimer(){
  const el=$('#turnT'),S=NET.s;
  if(!G.online||!S||S.phase!=='playing'||NET.busy){el.classList.remove('on');return}
  const sec=Math.ceil((NET.endAt-Date.now())/1000),mine=S.seat===S.me,p=S.players[S.seat];
  if(!p)return;
  el.classList.add('on');el.classList.toggle('hot',mine&&sec<=10);
  el.textContent=`${mine?'내 차례':p.name+(p.on?' 차례':' 연결 끊김')} · ${clamp(sec,0,60)}초`;
  if(!mine)$('#shotBtn').textContent=`${p.name} 님이 치는 중`;
}
setInterval(netTimer,500);

/* ── 대기실 ── */
function renderLobby(){
  const S=NET.s,host=S.host===S.me,n=S.players.filter(p=>p.on).length;
  $('#lbCode').textContent=S.code;
  $('#lbInfo').textContent=`${S.holes}홀 · ${S.ownClub?'내 클럽으로':'모두 같은 클럽(Lv5)'}`;
  $('#lbList').innerHTML=S.players.map((p,i)=>`<div class="res-line ${p.on?'':'off'}"><span class="dot" style="background:${PCOL[i]}"></span><b>${esc(p.name)}${i===S.me?' (나)':''}</b><span class="lbtag">${!p.on?'연결 끊김':i===S.host?'방장':'준비됨'}</span></div>`).join('')
    +Array.from({length:4-S.players.length},()=>'<div class="res-line empty">빈 자리</div>').join('');
  const b=$('#lbStart');b.disabled=!host||n<2;b.textContent=!host?'방장이 시작하길 기다려요':n<2?'친구를 기다리는 중이에요':`${n}명이서 시작`;
}
const inviteUrl=()=>`${CONF.SITE}?room=${NET.code}`;
async function invite(){
  const text=`오늘부터 골퍼 같이 쳐요! 방 코드 ${NET.code}`,url=inviteUrl();
  try{
    if(NATIVE&&NATIVE.Share){await NATIVE.Share.share({title:'오늘부터 골퍼',text,url,dialogTitle:'친구 초대'});return}
    if(navigator.share){await navigator.share({title:'오늘부터 골퍼',text,url});return}
  }catch(e){if(/cancel|abort/i.test(String(e&&(e.name+e.message))))return}
  try{await navigator.clipboard.writeText(`${text}\n${url}`);toast('초대 글을 복사했어요. 친구에게 붙여 넣어 주세요',2000)}catch(e){toast(`방 코드 ${NET.code}를 친구에게 알려 주세요`,2500)}
}
/* 초대 링크로 앱이 열렸을 때: todaygolf://room/ABCD 또는 https://…/?room=ABCD */
function openInvite(url){
  const m=/^todaygolf:\/\/room\/([A-Za-z]{4})/.exec(url||'')||/[?&]room=([A-Za-z]{4})/.exec(url||'');if(!m)return;
  const code=cleanCode(m[1]);if(NET.s&&NET.code===code)return;
  if(NET.s||(G.started&&G.phase!=='idle')){toast(`초대받은 방 코드: ${code} · 지금 게임을 끝내고 들어가 주세요`,3500);$('#onCode').value=code;return}
  openOnline(code);
}
if(NATIVE&&NATIVE.App){NATIVE.App.addListener('appUrlOpen',e=>openInvite(e.url));NATIVE.App.getLaunchUrl().then(r=>r&&openInvite(r.url)).catch(()=>{})}

seg('#onHoles',()=>{});seg('#onClub',()=>{});
$('#onCreate').addEventListener('click',createOnlineRoom);
$('#onJoin').addEventListener('click',()=>joinRoom($('#onCode').value));
$('#onCode').addEventListener('input',e=>{e.target.value=cleanCode(e.target.value)});
$('#onResume').addEventListener('click',()=>{const l=store.get(ROOM_KEY);if(l)joinRoom(l.code,l.pid)});
$('#onLocal').addEventListener('click',()=>{renderNames();showModal('setup')});
$('#lbInvite').addEventListener('click',invite);
$('#lbStart').addEventListener('click',()=>netSend({type:'start'}));
$('#lbLeave').addEventListener('click',()=>{netLeave();openOnline()});
