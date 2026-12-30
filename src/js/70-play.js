/* 공 · 안내선 */
const ballGeo=new THREE.SphereGeometry(.045,32,24);
// 딤플: 구 위에 고르게 흩은 점을 펼친 그림에 그려 요철로 쓴다
const DIMPLE=(()=>{const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,512,256);const n=330;
  for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,v=Math.acos(y)/Math.PI*256,u=(i*.381966%1)*512,rx=Math.min(120,7.2/Math.max(.05,Math.sqrt(1-y*y)));[-512,0,512].forEach(o=>{x.save();x.translate(u+o,v);x.scale(rx/7.2,1);const g=x.createRadialGradient(0,0,1,0,0,7.2);g.addColorStop(0,'#555');g.addColorStop(.7,'#777');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.arc(0,0,7.2,0,7);x.fill();x.restore()})}
  const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t})();
const balls=[0,1,2,3].map(()=>{const m=new THREE.Mesh(ballGeo,new THREE.MeshPhongMaterial({color:TC(THEME.ball),bumpMap:DIMPLE,bumpScale:.0012,specular:0x333333,shininess:50}));m.visible=false;scene.add(m);return m});
const bshadows=[0,1,2,3].map(()=>{const m=new THREE.Mesh(new THREE.CircleGeometry(.045,28),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.35,depthWrite:false}));m.rotation.x=-Math.PI/2;m.visible=false;scene.add(m);return m});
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

