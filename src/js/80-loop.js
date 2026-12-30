/* ================== 루프 ================== */
let lastT=performance.now(),frame=0;
const camPos=V3(0,40,60),camLook=V3(0,0,-100);
function proj(x,h,y){_v.set(x,h,y).project(camera);return{x:(_v.x+1)/2*CW,y:(1-_v.y)/2*CH,vis:_v.z<1}}
function loop(now){const dt=Math.min(.05,(now-lastT)/1000);lastT=now;frame++;update(dt);render();drawMaps(frame);requestAnimationFrame(loop)}
function launch(){G.phase='flight';G.anim={t:0,stage:G.shot.flight?'flight':'roll',ri:0,rt:0};G.trail=[]}
function update(dt){
  if(G.windFlash>0)G.windFlash=Math.max(0,G.windFlash-dt*.6);
  const put=CLUBS[G.club].putter;
  if(G.debugAng!=null){G.swingAng=G.debugAng}
  else if(G.phase==='gauge'){
    const g=G.gauge;g.v+=g.d*dt/1.15;
    if(g.v>=1){g.v=1;g.d=-1}if(g.v<=0){g.v=0;g.d=1}
    $('#gMark').style.bottom=(g.v*100)+'%';
    G.swingAng=g.v*(put?.55:2.35);
  }else if(G.phase==='windup'){ // 온라인: 다른 사람의 백스윙
    G.swingT+=dt;const t=Math.min(1,G.swingT/.7);G.swingAng=(put?.4:2.1)*t*t*(3-2*t);
    if(t>=1){G.phase='swing';G.swingT=0;G.swingFrom=G.swingAng;if(G.shot.crit){fxText('CRITICAL!','',G.players[G.order[0]].name);burst(G.shot.start,THEME.fx.crit,26)}}
  }else if(G.phase==='swing'){
    G.swingT+=dt;const T=put?.22:.16,t=Math.min(1,G.swingT/T);
    G.swingAng=G.swingFrom*(1-t*t);
    if(t>=1)launch();
  }else if(G.phase==='flight'||G.phase==='settle'){
    const fin=G.shot&&G.shot.club.putter?-.45:-2.75;G.swingAng+=(fin-G.swingAng)*(1-Math.pow(.004,dt));
  }else G.swingAng+=(0-G.swingAng)*(1-Math.pow(.01,dt));
  if(G.phase==='flight'&&G.anim){
    const A=G.anim,s=G.shot;
    if(A.stage==='flight'){
      A.t+=dt/s.flight.dur;
      if(A.t>=1){A.t=1;A.stage='roll';A.rt=0;const r=s.roll.res;if(r==='water'||r==='ob'||r==='bunker')burst(s.flight.land,r==='bunker'?THEME.fx.sand:r==='water'?THEME.fx.water:THEME.fx.ob,r==='bunker'?14:10)}
      const p=s.flight.f(A.t);G.trail.push({x:p.x,y:p.y,h:s.flight.apex*4*A.t*(1-A.t)});if(G.trail.length>140)G.trail.shift();
    }else{
      A.rt+=dt*40*1.6;
      if(A.rt>=s.roll.pts.length-1){A.rt=s.roll.pts.length-1;G.phase='settle';G.anim=null;setTimeout(finishShot,350)}
    }
  }
  G.fx=G.fx.filter(f=>(f.life-=dt*1.1)>0);G.fx.forEach(f=>{f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=160*dt});
  // 카메라
  const p=cur();
  if(p&&G.course){
    let tp,tl,k=1-Math.pow(.03,dt);
    const aimView=a=>{const D=dirVec(a),P=perpVec(a),b=p.pos;
      if(put&&(!G.shot||G.phase!=='flight')){tp=V3(b.x-D.x*3.8+P.x*.55,1.75,b.y-D.y*3.8+P.y*.55);const L=clamp(dist(b,pin())*.6,3,10);tl=V3(b.x+D.x*L,0,b.y+D.y*L)}
      else{const lo=.85-golfer.ballD*.55;tp=V3(b.x-D.x*5.6+P.x*lo,2.6,b.y-D.y*5.6+P.y*lo);tl=V3(b.x+D.x*38,3,b.y+D.y*38)}};
    if(G.phase==='aim'||G.phase==='gauge'||G.phase==='swing'||G.phase==='windup'||G.phase==='idle'||!G.shot)aimView(G.aim);
    else{
      const s=G.shot,D=dirVec(s.a),b=ballNow(),pt=s.club.putter;
      const inAir=G.anim&&G.anim.stage==='flight';
      const back=pt?3.8:inAir?11+b.h*.35:10;
      tp=V3(b.x-D.x*back,(pt?1.8:inAir?3.4:5)+b.h*.75,b.y-D.y*back);
      tl=V3(b.x+D.x*(pt?2:5),b.h*.85,b.y+D.y*(pt?2:5));
      k=1-Math.pow(inAir?.0005:.01,dt);
    }
    if(G.debugCam){tp=G.debugCam.p;tl=G.debugCam.l;k=1}
    camPos.lerp(tp,k);camLook.lerp(tl,k);
    camera.position.copy(camPos);camera.lookAt(camLook);
  }
  // 바람 줄기 (화면 기준)
  while(G.streaks.length<46)G.streaks.push({x:Math.random()*CW,y:Math.random()*CH,l:.4+Math.random()*.6});
  const hd=Math.atan2(camLook.x-camPos.x,-(camLook.z-camPos.z)),wr=windRel(hd);
  G.wsx=wr.cross;G.wsy=-wr.along*.45;
  G.streaks.forEach(st=>{st.x+=G.wsx*dt*16*st.l;st.y+=G.wsy*dt*16*st.l;if(st.x<-30)st.x=CW+20;if(st.x>CW+30)st.x=-20;if(st.y<-30)st.y=CH+20;if(st.y>CH+30)st.y=-20});
  drawWind();netTick();
}

/* ================== 렌더 ================== */
function render(){
  if(!G.course)return;
  const p=cur();
  // 골퍼
  if(p){
    const flying=(G.phase==='flight'||G.phase==='settle')&&G.shot;
    golfer.setClub(flying?G.shot.club.id:CLUBS[G.club].id);
    if(flying)placeGolfer(G.shot.start,G.shot.a);else placeGolfer(p.pos,G.aim);
    golfer.pose(G.swingAng||0);
    golfer.visible=!(p.done&&G.phase!=='flight'&&G.phase!=='settle');
  }
  // 공
  G.players.forEach((q,i)=>{
    const m=balls[i],sh=bshadows[i];let vis=G.started&&!q.done,pos=q.pos,h=0;
    if(q===p&&G.shot&&(G.phase==='flight'||G.phase==='settle')){const b=ballNow();pos=b;h=b.h;vis=true;const r=G.shot.roll.res;if(G.phase==='settle'&&(r==='water'||r==='holed'))vis=false}
    if(!G.started&&i===0){vis=true}
    m.visible=sh.visible=vis;if(!vis)return;
    m.material.color.set(q.color===THEME.players[0]?THEME.ball:q.color);
    m.position.set(pos.x,h+.045,pos.y);const d=m.position.distanceTo(camera.position);const sc=Math.max(1,d*.0085/.045);m.scale.setScalar(sc);
    sh.position.set(pos.x,.02,pos.y);sh.scale.setScalar(sc*(1+h*.02));sh.material.opacity=Math.max(.08,.35-h*.006);
  });
  for(let i=G.players.length;i<4;i++){balls[i].visible=bshadows[i].visible=false}
  // 깃발 (바람 방향으로 펄럭)
  if(flagPivot&&flagCloth){const W=windVec(),sp=G.wind.spd,tm=performance.now()/1000;
    // 돌풍: 바람 세기가 시간에 따라 출렁임
    const gust=sp<.3?0:clamp(.6+.8*fbm(tm*.7,3.1,7.7),.35,1.4),se=sp*gust;
    flagPivot.rotation.y=sp>.3?Math.atan2(-W.y,W.x)+Math.sin(tm*(1.1+se*.25))*(.05+se*.025)+(fbm(tm*.9,1,2)-.5)*.25:Math.sin(tm*.7)*.05;flagPivot.rotation.z=0;
    const th=clamp(1.4-se*.2,.04,1.4),ct=Math.cos(th),st=Math.sin(th);
    const p=flagCloth.geometry.attributes.position,b=flagCloth.userData.base,amp=sp<.3?.008:.03+Math.min(se,10)*.017,fr=3+se*1.4;
    for(let i=0;i<p.count;i++){const x=b[i*3],y=b[i*3+1],k=x/.62,kk=k*k,xs=x-amp*.7*kk;
      const wv=Math.sin(x*11-tm*fr+y*2.5)*amp*k+Math.sin(x*25-tm*fr*1.8+y*4)*amp*.3*kk;
      const flap=Math.sin(x*8-tm*fr*.9)*amp*.35*kk;
      p.setXYZ(i,.016+xs*ct,y-xs*st+flap,wv)}
    p.needsUpdate=true;flagCloth.geometry.computeVertexNormals()}
  updateGuide();
  renderer.render(scene,camera);
  // 오버레이: 라벨
  const lp=$('#lblPin'),ll=$('#lblLand');
  if(p&&G.started){
    const C=G.course,pp=proj(C.pin.x,2.5,C.pin.y);let x=pp.x,y=pp.y,txt=`🚩 ${fmtD(dist(p.pos,C.pin))}`;
    if(!pp.vis||x<34||x>CW-34){const rel=normAng(angleTo(p.pos,C.pin)-G.aim);x=rel<0?40:CW-40;y=clamp(pp.vis?y:CH*.35,40,CH-40);txt=(rel<0?'◀ ':'')+txt+(rel<0?'':' ▶')}
    if(G.pred&&!G.pred.putt&&(G.phase==='aim'||G.phase==='gauge')){const lq=proj(G.pred.land.x,.2,G.pred.land.y);if(lq.vis&&Math.abs(lq.x-x)<110&&Math.abs(lq.y-8-y)<30)y=lq.y-8-30}
    lp.style.display='block';lp.style.left=x+'px';lp.style.top=y+'px';lp.textContent=txt;
  }else lp.style.display='none';
  if(G.pred&&!G.pred.putt&&(G.phase==='aim'||G.phase==='gauge')&&G.started){const P=G.pred,lq=proj(P.land.x,.2,P.land.y);if(lq.vis){ll.style.display='block';ll.style.left=lq.x+'px';ll.style.top=(lq.y-8)+'px';ll.textContent=`무풍 ${Math.round(P.carry)}m`}else ll.style.display='none'}
  else ll.style.display='none';
  // 오버레이: 파티클 · 바람
  fctx.setTransform(DPR,0,0,DPR,0,0);fctx.clearRect(0,0,CW,CH);
  G.fx.forEach(f=>{const s=proj(f.wx,.3,f.wy);if(!s.vis)return;fctx.globalAlpha=Math.max(0,f.life);fctx.fillStyle=f.col;fctx.beginPath();fctx.arc(s.x+f.x,s.y+f.y,3*f.life+1,0,7);fctx.fill()});fctx.globalAlpha=1;
  const wl=Math.hypot(G.wsx||0,G.wsy||0),spd=G.wind.spd;
  if(spd>.3&&wl>.05){fctx.lineCap='round';fctx.lineWidth=1.5;G.streaks.forEach(st=>{const L=(6+spd*3.2)*st.l;fctx.strokeStyle=`rgba(${THEME.wind.streak},${.1+spd*.018})`;fctx.beginPath();fctx.moveTo(st.x,st.y);fctx.lineTo(st.x-G.wsx/wl*L,st.y-G.wsy/wl*L);fctx.stroke()})}
}

