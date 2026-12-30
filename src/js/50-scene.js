/* ================== 3D 장면 ================== */
const stage=$('#stage'),gl=$('#gl'),fxc=$('#fx'),fctx=fxc.getContext('2d');
const renderer=new THREE.WebGLRenderer({canvas:gl,antialias:true,alpha:true,logarithmicDepthBuffer:true});
renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
const scene=new THREE.Scene();
scene.fog=new THREE.Fog(TC(THEME.sky.fog),THEME.sky.fogNear,THEME.sky.fogFar);
const camera=new THREE.PerspectiveCamera(58,1,.1,2600);
scene.add(new THREE.HemisphereLight(TC(THEME.sky.hemiSky),TC(THEME.sky.hemiGround),THEME.sky.hemiPower));
const sun=new THREE.DirectionalLight(TC(THEME.sky.sun),THEME.sky.sunPower);sun.position.set(-60,120,40);scene.add(sun);
{const o=new THREE.Mesh(new THREE.PlaneGeometry(8000,8000),new THREE.MeshLambertMaterial({color:TC(THEME.sky.outerGround)}));o.rotation.x=-Math.PI/2;o.position.y=-.8;o.renderOrder=-1;scene.add(o)}
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
const _m4=new THREE.Matrix4(),_q=new THREE.Quaternion(),_v=new THREE.Vector3(),_s=new THREE.Vector3();
let CW=0,CH=0,DPR=1,courseGroup=null,flagPivot=null;
function resize(){const r=stage.getBoundingClientRect();CW=r.width;CH=r.height;DPR=Math.min(2,window.devicePixelRatio||1);renderer.setSize(CW,CH,false);camera.aspect=CW/Math.max(1,CH);camera.updateProjectionMatrix();fxc.width=CW*DPR;fxc.height=CH*DPR;sizeMaps()}
window.addEventListener('resize',resize);

/* 위에서 본 코스 그리기 (3D 바닥 텍스처 · 지도 공용) */
function drawTop(c,V,o){
  const C=G.course,k=V.s,T=THEME.course;
  const w2s=p=>({x:(p.x-V.x)*k+V.W/2,y:(p.y-V.y)*k+V.H/2});
  const line=(L,w,col,cc)=>{cc=cc||c;cc.strokeStyle=col;cc.lineWidth=w;cc.lineCap='round';cc.lineJoin='round';cc.beginPath();L.forEach((p,i)=>{const s=w2s(p);i?cc.lineTo(s.x,s.y):cc.moveTo(s.x,s.y)});cc.stroke()};
  const ell=(e,fill,edge)=>{const s=w2s(e);c.beginPath();c.ellipse(s.x,s.y,e.rx*k,e.ry*k,e.rot,0,Math.PI*2);c.fillStyle=fill;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=Math.max(1,.7*k);c.stroke()}};
  c.fillStyle=T.ob;c.fillRect(0,0,V.W,V.H);
  if(o.tex)C.trees.forEach(t=>{const s=w2s({x:t.x+1.2,y:t.y+1.2});c.fillStyle=T.treeShadow;c.beginPath();c.arc(s.x,s.y,t.r*k*.9,0,7);c.fill()});
  else C.trees.forEach(t=>{const s=w2s(t);c.fillStyle=t.c<.5?T.mapTree[0]:T.mapTree[1];c.beginPath();c.arc(s.x,s.y,Math.max(1.2,t.r*k),0,7);c.fill()});
  line(C.roughLine,(C.roughHalf*2+.6)*k,T.obLine);
  line(C.roughLine,C.roughHalf*2*k,T.rough);
  if(C.fwLine.length>1){
    line(C.fwLine,(C.fwHalf*2+1.5)*k,T.fairwayEdge);
    if(o.tex){const fc=document.createElement('canvas');fc.width=V.W;fc.height=V.H;const f=fc.getContext('2d');line(C.fwLine,C.fwHalf*2*k,T.fairway,f);f.globalCompositeOperation='source-atop';const band=T.stripeWidth*k;for(let y=0;y<V.H;y+=band*2){f.fillStyle='rgba(255,255,255,.08)';f.fillRect(0,y,V.W,band)}c.drawImage(fc,0,0)}
    else line(C.fwLine,C.fwHalf*2*k,T.fairway);
  }
  {const a=w2s({x:-5,y:-4}),b=w2s({x:5,y:4});c.fillStyle=T.tee;c.fillRect(a.x,a.y,b.x-a.x,b.y-a.y)}
  if(!o.tex)C.markers.forEach(m=>{const s=w2s(m);c.fillStyle=m.c;c.beginPath();c.arc(s.x,s.y,Math.max(1.8,.9*k),0,7);c.fill()});
  C.waters.forEach(w=>{ell({...w,rx:w.rx+.8,ry:w.ry+.8},T.waterBank);ell(w,T.water,T.waterEdge);const s=w2s(w);c.beginPath();c.ellipse(s.x,s.y,w.rx*k*.72,w.ry*k*.55,w.rot,0,7);c.fillStyle=T.waterShine;c.fill()});
  C.bunkers.forEach(b=>{ell({...b,rx:b.rx+.7,ry:b.ry+.7},T.sandLip);ell(b,T.sand,T.sandEdge)});
  {const g=w2s(C.green);c.fillStyle=T.fringe;c.beginPath();c.arc(g.x,g.y,(C.green.r+3)*k,0,7);c.fill();
   const gr=c.createRadialGradient(g.x-C.green.r*k*.3,g.y-C.green.r*k*.3,1,g.x,g.y,C.green.r*k);gr.addColorStop(0,T.greenLight);gr.addColorStop(1,T.greenDark);
   c.fillStyle=gr;c.beginPath();c.arc(g.x,g.y,C.green.r*k,0,7);c.fill();
   }
  if(o.tex){for(let i=0;i<V.W*V.H/160;i++){c.fillStyle=Math.random()<.5?T.grain[0]:T.grain[1];c.fillRect(Math.random()*V.W,Math.random()*V.H,1.5,1.5)}return}
  // 지도용: 핀·예상선·공
  const ps=w2s(C.pin);c.fillStyle=THEME.mapPin;c.beginPath();c.moveTo(ps.x,ps.y);c.lineTo(ps.x,ps.y-12);c.lineTo(ps.x+8,ps.y-9);c.lineTo(ps.x,ps.y-6);c.fill();c.strokeStyle='#fff';c.lineWidth=1.2;c.beginPath();c.moveTo(ps.x,ps.y);c.lineTo(ps.x,ps.y-12);c.stroke();
  const p=cur();
  if(p&&(G.phase==='aim'||G.phase==='gauge')&&G.pred){const P=G.pred;c.setLineDash([4,4]);c.strokeStyle='rgba(255,255,255,.9)';c.lineWidth=1.5;c.beginPath();
    if(P.putt){const a=w2s(p.pos),b=w2s(P.end);c.moveTo(a.x,a.y);c.lineTo(b.x,b.y)}else P.path.forEach((q,i)=>{const s=w2s(q);i?c.lineTo(s.x,s.y):c.moveTo(s.x,s.y)});c.stroke();c.setLineDash([]);
    if(!P.putt){const a=w2s(P.land);c.beginPath();c.arc(a.x,a.y,Math.max(3,P.spread*k),0,7);c.stroke()}}
  if(G.trail.length>1){c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=1.5;c.beginPath();G.trail.forEach((q,i)=>{const s=w2s(q);i?c.lineTo(s.x,s.y):c.moveTo(s.x,s.y)});c.stroke()}
  G.players.forEach(q=>{if(q.done&&q!==p)return;let pos=q.pos;if(q===p&&G.shot&&(G.phase==='flight'||G.phase==='settle'))pos=ballNow();const s=w2s(pos);c.fillStyle='#fff';c.strokeStyle=q.color==='#ffffff'?'#333':q.color;c.lineWidth=2;c.beginPath();c.arc(s.x,s.y,q===p?4:3,0,7);c.fill();c.stroke()});
}
function fitView(W,H,pad){const C=G.course;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;C.roughLine.forEach(p=>{x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)});const m=C.roughHalf+pad;x0-=m;x1+=m;y0-=m;y1+=m;const s=Math.min(W/(x1-x0),H/(y1-y0));return{x:(x0+x1)/2,y:(y0+y1)/2,s,W,H}}

