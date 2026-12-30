/* 공 · 안내선 */
const ballGeo=new THREE.SphereGeometry(.045,16,12);
const balls=[0,1,2,3].map(()=>{const m=new THREE.Mesh(ballGeo,new THREE.MeshLambertMaterial({color:TC(THEME.ball)}));m.visible=false;scene.add(m);return m});
const bshadows=[0,1,2,3].map(()=>{const m=new THREE.Mesh(new THREE.CircleGeometry(.045,14),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.35,depthWrite:false}));m.rotation.x=-Math.PI/2;m.visible=false;scene.add(m);return m});
const DOTS=180;
const dots=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),new THREE.MeshBasicMaterial({color:TC(THEME.guide.color),transparent:true,opacity:THEME.guide.dotsOpacity,fog:false}),DOTS);dots.count=0;dots.frustumCulled=false;scene.add(dots);
const landRing=new THREE.Mesh(new THREE.RingGeometry(.86,1,48),new THREE.MeshBasicMaterial({color:TC(THEME.guide.color),transparent:true,opacity:THEME.guide.ringOpacity,fog:false,depthWrite:false}));landRing.rotation.x=-Math.PI/2;scene.add(landRing);
const landFill=new THREE.Mesh(new THREE.CircleGeometry(.86,40),new THREE.MeshBasicMaterial({color:TC(THEME.guide.color),transparent:true,opacity:THEME.guide.fillOpacity,fog:false,depthWrite:false}));landFill.rotation.x=-Math.PI/2;scene.add(landFill);
function updateGuide(){
  const p=cur(),show=(G.phase==='aim'||G.phase==='gauge')&&G.pred&&p&&G.started;
  let n=0;landRing.visible=landFill.visible=false;
  if(show){
    const P=G.pred,pts=[];
    if(P.putt){const L=dist(p.pos,P.end),N=clamp(Math.round(L/.3),4,60);for(let i=1;i<=N;i++){const t=i/N;pts.push([p.pos.x+(P.end.x-p.pos.x)*t,.03,p.pos.y+(P.end.y-p.pos.y)*t])}}
    else{
      const N=P.path.length-1;P.path.forEach((q,i)=>{if(!i)return;const t=i/N;pts.push([q.x,P.apex*4*t*(1-t)+.1,q.y])});
      const rl=dist(P.land,P.rend),M=Math.round(rl/1.5);for(let i=1;i<=M;i++){const t=i/M;pts.push([P.land.x+(P.rend.x-P.land.x)*t,.06,P.land.y+(P.rend.y-P.land.y)*t])}
      const G2=Math.max(6,Math.round(P.carry/5));for(let i=1;i<G2;i++){const t=i/G2,q=P.path[Math.round(t*N)];pts.push([q.x,.04,q.y,1])}
      const r=Math.max(1.5,P.spread);landRing.visible=landFill.visible=true;landRing.position.set(P.land.x,.05,P.land.y);landFill.position.copy(landRing.position);landRing.scale.set(r,r,1);landFill.scale.set(r,r,1);
    }
    pts.forEach(a=>{if(n>=DOTS)return;_v.set(a[0],a[1],a[2]);const d=_v.distanceTo(camera.position);const r=Math.max(P.putt?.025:.05,d*.0042)*(a[3]?.55:1);_m4.compose(_v,_q,_s.set(r,r,r));dots.setMatrixAt(n++,_m4)});
  }
  dots.count=n;dots.instanceMatrix.needsUpdate=true;
}
function ballNow(){
  const s=G.shot,A=G.anim;
  if(G.phase==='flight'&&s&&A){
    if(A.stage==='flight'){const p=s.flight.f(A.t);return{x:p.x,y:p.y,h:s.flight.apex*4*A.t*(1-A.t)}}
    const i=Math.floor(A.rt),f=A.rt-i,pts=s.roll.pts,a=pts[i],b=pts[Math.min(i+1,pts.length-1)];return{x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,h:0}
  }
  if(G.phase==='settle'&&s)return{x:s.roll.end.x,y:s.roll.end.y,h:0};
  const p=cur();return{x:p.pos.x,y:p.pos.y,h:0};
}

/* 화면 드래그 = 방향 조절 */
(function(){let dn=false,lx=0,mv=0;
  gl.addEventListener('pointerdown',e=>{if(G.phase==='gauge'){stopSwing();return}if(G.phase!=='aim')return;dn=true;lx=e.clientX;mv=0;gl.setPointerCapture(e.pointerId)});
  gl.addEventListener('pointermove',e=>{if(!dn)return;const dx=e.clientX-lx;lx=e.clientX;mv+=Math.abs(dx);G.aim+=dx*(CLUBS[G.club].putter?.0012:.003);G.aimTouched=true;G.pred=predict(cur(),CLUBS[G.club]);updateInfo()});
  const up=()=>{if(dn&&mv>3)updateTip();dn=false};gl.addEventListener('pointerup',up);gl.addEventListener('pointercancel',up);
})();
$('#shotBtn').addEventListener('click',()=>{if(G.phase==='aim')startSwing();else if(G.phase==='gauge')stopSwing()});
window.addEventListener('keydown',e=>{
  if($('.modal.on'))return;
  if(e.code==='Space'){e.preventDefault();if(G.phase==='aim')startSwing();else if(G.phase==='gauge')stopSwing()}
  if(e.code==='ArrowLeft')nudgeAim(-1);if(e.code==='ArrowRight')nudgeAim(1);
  if(e.code==='KeyM')toggleMap();
});

/* 지도 (보기 전용) */
const mini=$('#mini'),mctx=mini.getContext('2d'),mapC=$('#mapC'),mapX=mapC.getContext('2d');
function sizeMaps(){const r=mini.getBoundingClientRect();mini.width=r.width*DPR;mini.height=r.height*DPR;const q=mapC.getBoundingClientRect();if(q.width){mapC.width=q.width*DPR;mapC.height=q.height*DPR}}
function toggleMap(force){const on=force!=null?force:!$('#mapView').classList.contains('on');$('#mapView').classList.toggle('on',on);if(on)sizeMaps()}
mini.addEventListener('click',()=>toggleMap(true));
$('#mapView').addEventListener('click',()=>toggleMap(false));
function drawMaps(frame){
  if(!G.course)return;
  if(frame%2===0&&mini.width){mctx.setTransform(1,0,0,1,0,0);drawTop(mctx,fitView(mini.width,mini.height,8),{})}
  if($('#mapView').classList.contains('on')&&mapC.width){mapX.setTransform(1,0,0,1,0,0);drawTop(mapX,fitView(mapC.width,mapC.height,14),{})}
}

