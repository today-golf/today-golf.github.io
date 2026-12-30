/* ================== 3D 장면 ================== */
const stage=$('#stage'),gl=$('#gl'),fxc=$('#fx'),fctx=fxc.getContext('2d');
const renderer=new THREE.WebGLRenderer({canvas:gl,antialias:true,alpha:true,logarithmicDepthBuffer:true});
renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
const scene=new THREE.Scene();
scene.fog=new THREE.Fog(TC(THEME.sky.fog),THEME.sky.fogNear,THEME.sky.fogFar);
const camera=new THREE.PerspectiveCamera(58,1,.1,2600);
scene.add(new THREE.HemisphereLight(TC(THEME.sky.hemiSky),TC(THEME.sky.hemiGround),THEME.sky.hemiPower));
const sun=new THREE.DirectionalLight(TC(THEME.sky.sun),THEME.sky.sunPower);scene.add(sun,sun.target);
// 해 방향 (바닥 → 해). 골퍼·깃대 그림자, 나무 그림자 그림, 벙커 그늘이 모두 이 방향을 쓴다
const SUN_DIR=new THREE.Vector3(...THEME.sky.sunDir).normalize();
// 실시간 그림자는 골퍼·클럽·깃대 둘레 좁은 범위만 (나무는 바닥 그림에 그려서 휴대폰에서도 가볍게)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
{const R=THEME.sky.shadowRange,c=sun.shadow.camera;sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);c.left=c.bottom=-R;c.right=c.top=R;c.near=1;c.far=60;sun.shadow.bias=-.0006;sun.shadow.normalBias=.012}
function aimSun(x,z){sun.target.position.set(x,0,z);sun.position.copy(SUN_DIR).multiplyScalar(30).add(sun.target.position)}
aimSun(0,0);
const castShadows=o=>o.traverse(m=>{if(m.isMesh&&!m.material.transparent)m.castShadow=true});
{const o=new THREE.Mesh(new THREE.PlaneGeometry(8000,8000),new THREE.MeshLambertMaterial({color:TC(THEME.sky.outerGround)}));o.rotation.x=-Math.PI/2;o.position.y=-.8;o.renderOrder=-1;scene.add(o)}
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
const _m4=new THREE.Matrix4(),_q=new THREE.Quaternion(),_v=new THREE.Vector3(),_s=new THREE.Vector3();
let CW=0,CH=0,DPR=1,courseGroup=null,flagPivot=null;
function resize(){const r=stage.getBoundingClientRect();CW=r.width;CH=r.height;DPR=Math.min(2,window.devicePixelRatio||1);renderer.setSize(CW,CH,false);camera.aspect=CW/Math.max(1,CH);camera.updateProjectionMatrix();fxc.width=CW*DPR;fxc.height=CH*DPR;sizeMaps()}
window.addEventListener('resize',resize);

const isPine=t=>t.c<(t.far?THEME.trees.farPineShare:THEME.trees.pineShare);
/* 위에서 본 코스 그리기 (3D 바닥 텍스처 · 지도 공용) */
function drawTop(c,V,o){
  const C=G.course,k=V.s,T=THEME.course;
  const w2s=p=>({x:(p.x-V.x)*k+V.W/2,y:(p.y-V.y)*k+V.H/2});
  const line=(L,w,col,cc)=>{cc=cc||c;cc.strokeStyle=col;cc.lineWidth=w;cc.lineCap='round';cc.lineJoin='round';cc.beginPath();L.forEach((p,i)=>{const s=w2s(p);i?cc.lineTo(s.x,s.y):cc.moveTo(s.x,s.y)});cc.stroke()};
  const ell=(e,fill,edge)=>{const s=w2s(e);c.beginPath();c.ellipse(s.x,s.y,e.rx*k,e.ry*k,e.rot,0,Math.PI*2);c.fillStyle=fill;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=Math.max(1,.7*k);c.stroke()}};
  c.fillStyle=T.ob;c.fillRect(0,0,V.W,V.H);
  if(!o.tex)C.trees.forEach(t=>{const s=w2s(t);c.fillStyle=t.c<.5?T.mapTree[0]:T.mapTree[1];c.beginPath();c.arc(s.x,s.y,Math.max(1.2,t.r*k),0,7);c.fill()});
  line(C.roughLine,(C.roughHalf*2+.6)*k,T.obLine);
  line(C.roughLine,C.roughHalf*2*k,T.rough);
  if(C.fwLine.length>1){
    line(C.fwLine,(C.fwHalf*2+1.5)*k,T.fairwayEdge);
    if(o.tex){const fc=document.createElement('canvas');fc.width=V.W;fc.height=V.H;const f=fc.getContext('2d');line(C.fwLine,C.fwHalf*2*k,T.fairway,f);f.globalCompositeOperation='source-atop';const band=T.stripeWidth*k;for(let y=0;y<V.H;y+=band*2){f.fillStyle=T.stripe;f.fillRect(0,y,V.W,band)}c.drawImage(fc,0,0)}
    else line(C.fwLine,C.fwHalf*2*k,T.fairway);
  }
  {const a=w2s({x:-5,y:-4}),b=w2s({x:5,y:4});c.fillStyle=T.tee;c.fillRect(a.x,a.y,b.x-a.x,b.y-a.y)}
  if(!o.tex)C.markers.forEach(m=>{const s=w2s(m);c.fillStyle=m.c;c.beginPath();c.arc(s.x,s.y,Math.max(1.8,.9*k),0,7);c.fill()});
  C.waters.forEach(w=>{ell({...w,rx:w.rx+.8,ry:w.ry+.8},T.waterBank);ell(w,T.water,T.waterEdge);const s=w2s(w);c.beginPath();c.ellipse(s.x,s.y,w.rx*k*.72,w.ry*k*.55,w.rot,0,7);c.fillStyle=T.waterShine;c.fill()});
  if(!o.tex)C.bunkers.forEach(b=>{ell({...b,rx:b.rx+.7,ry:b.ry+.7},T.sandLip);ell(b,T.sand,T.sandEdge)});
  if(!o.tex){const g=w2s(C.green);c.fillStyle=T.fringe;c.beginPath();c.arc(g.x,g.y,(C.green.r+3)*k,0,7);c.fill();
   const gr=c.createRadialGradient(g.x-C.green.r*k*.3,g.y-C.green.r*k*.3,1,g.x,g.y,C.green.r*k);gr.addColorStop(0,T.greenLight);gr.addColorStop(1,T.greenDark);
   c.fillStyle=gr;c.beginPath();c.arc(g.x,g.y,C.green.r*k,0,7);c.fill();
   }
  if(o.tex){ // 나무 그림자: 해 반대쪽으로 길게 (줄기 + 잎 덩어리)
    const sx=-SUN_DIR.x/SUN_DIR.y,sy=-SUN_DIR.z/SUN_DIR.y,sl=Math.hypot(sx,sy),sa=Math.atan2(sy,sx);
    C.trees.concat(C.far||[]).forEach(t=>{const pine=isPine(t),H=t.r*(pine?3.6:3.1),R=H*(pine?.3:.34),s=w2s(t),at=H*(pine?.45:.68);
      c.strokeStyle=T.treeShadow;c.lineWidth=H*.05*k;c.lineCap='butt';c.beginPath();c.moveTo(s.x,s.y);c.lineTo(s.x+sx*(at-R*.5)*k,s.y+sy*(at-R*.5)*k);c.stroke();
      c.save();c.translate(s.x+sx*at*k,s.y+sy*at*k);c.rotate(sa);c.scale(R*k*(pine?1.35:1)*Math.max(1,sl),R*k);
      const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,T.treeShadow);g.addColorStop(.72,T.treeShadow);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,7);c.fill();c.restore()});
    return}
  // 지도용: 핀·예상선·공
  const ps=w2s(C.pin);c.fillStyle=THEME.mapPin;c.beginPath();c.moveTo(ps.x,ps.y);c.lineTo(ps.x,ps.y-12);c.lineTo(ps.x+8,ps.y-9);c.lineTo(ps.x,ps.y-6);c.fill();c.strokeStyle='#fff';c.lineWidth=1.2;c.beginPath();c.moveTo(ps.x,ps.y);c.lineTo(ps.x,ps.y-12);c.stroke();
  const p=cur();
  if(p&&(G.phase==='aim'||G.phase==='gauge')&&G.pred){const P=G.pred;c.setLineDash([4,4]);c.strokeStyle='rgba(255,255,255,.9)';c.lineWidth=1.5;c.beginPath();
    if(P.putt){const a=w2s(p.pos),b=w2s(P.end);c.moveTo(a.x,a.y);c.lineTo(b.x,b.y)}else P.path.forEach((q,i)=>{const s=w2s(q);i?c.lineTo(s.x,s.y):c.moveTo(s.x,s.y)});c.stroke();c.setLineDash([]);
    if(!P.putt){const a=w2s(P.land);c.beginPath();c.arc(a.x,a.y,Math.max(3,P.spread*k),0,7);c.stroke()}}
  if(G.trail.length>1){c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=1.5;c.beginPath();G.trail.forEach((q,i)=>{const s=w2s(q);i?c.lineTo(s.x,s.y):c.moveTo(s.x,s.y)});c.stroke()}
  G.players.forEach(q=>{if(q.done&&q!==p)return;let pos=q.pos;if(q===p&&G.shot&&(G.phase==='flight'||G.phase==='settle'))pos=ballNow();const s=w2s(pos);c.fillStyle='#fff';c.strokeStyle=q.color==='#ffffff'?'#333':q.color;c.lineWidth=2;c.beginPath();c.arc(s.x,s.y,q===p?4:3,0,7);c.fill();c.stroke()});
}
// 짧게 깎은 곳(페어웨이·티) 표시 그림: 흰색이면 짧은 잔디 결, 검은색이면 러프 결
function drawShortMask(c,V){const C=G.course,k=V.s,X=p=>(p.x-V.x)*k+V.W/2,Y=p=>(p.y-V.y)*k+V.H/2;c.fillStyle='#000';c.fillRect(0,0,V.W,V.H);
  c.strokeStyle=c.fillStyle='#fff';c.lineCap=c.lineJoin='round';c.lineWidth=(C.fwHalf*2+1.5)*k;
  if(C.fwLine.length>1){c.beginPath();C.fwLine.forEach((p,i)=>i?c.lineTo(X(p),Y(p)):c.moveTo(X(p),Y(p)));c.stroke()}
  c.fillRect(X({x:-5}),Y({y:-4}),10*k,8*k)}
function fitView(W,H,pad){const C=G.course;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;C.roughLine.forEach(p=>{x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)});const m=C.roughHalf+pad;x0-=m;x1+=m;y0-=m;y1+=m;const s=Math.min(W/(x1-x0),H/(y1-y0));return{x:(x0+x1)/2,y:(y0+y1)/2,s,W,H}}

