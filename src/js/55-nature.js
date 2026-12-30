/* ── 자연물: 나무·깃발 ── */
function hash3(x,y,z){let h=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return h-Math.floor(h)}
function vnoise(x,y,z){const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z),fx=x-ix,fy=y-iy,fz=z-iz;const u=t=>t*t*(3-2*t);let r=0;
  for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++){r+=hash3(ix+a,iy+b,iz+c)*(a?u(fx):1-u(fx))*(b?u(fy):1-u(fy))*(c?u(fz):1-u(fz))}return r}
function fbm(x,y,z){return vnoise(x,y,z)*.6+vnoise(x*2.1,y*2.1,z*2.1)*.3+vnoise(x*4.3,y*4.3,z*4.3)*.1}
function mergeGeos(list){
  let n=0;const parts=list.map(g=>{const ng=g.index?g.toNonIndexed():g;if(!ng.getAttribute('color')){const c=new Float32Array(ng.attributes.position.count*3).fill(1);ng.setAttribute('color',new THREE.BufferAttribute(c,3))}n+=ng.attributes.position.count;return ng});
  const P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;
  parts.forEach(g=>{P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);C.set(g.attributes.color.array,o*3);U.set(g.attributes.uv.array,o*2);o+=g.attributes.position.count});
  const out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.BufferAttribute(P,3));out.setAttribute('normal',new THREE.BufferAttribute(N,3));out.setAttribute('color',new THREE.BufferAttribute(C,3));out.setAttribute('uv',new THREE.BufferAttribute(U,2));return out}
function paint(g,fn){const p=g.attributes.position,c=new Float32Array(p.count*3),col=new THREE.Color();for(let i=0;i<p.count;i++){fn(p.getX(i),p.getY(i),p.getZ(i),col);c[i*3]=col.r;c[i*3+1]=col.g;c[i*3+2]=col.b}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g}
/* 나무: 줄기 + 잎 그림 카드. 잎·껍질 그림은 처음 켤 때 코드로 그린다 (파일 없음)
   그림 칸(2×2): [0,0] 활엽수 잎 뭉치 A · [1,0] 솔가지 · [0,1] 활엽수 잎 뭉치 B · [1,1] 나무껍질 */
const TREE_TEX=(()=>{
  const N=512,H=N/2,mk=()=>{const c=document.createElement('canvas');c.width=c.height=N;return c.getContext('2d')};
  const col=mk(),al=mk();let sd=11;const r=()=>((sd=(sd*1664525+1013904223)>>>0)/4294967296);
  const g=l=>{const v=Math.round(l*255);return`rgb(${v},${v},${v})`};
  col.fillStyle=g(.55);col.fillRect(0,0,N,N);al.fillStyle='#000';al.fillRect(0,0,N,N);
  const cell=(cx,cy,f)=>{[col,al].forEach(c=>{c.save();c.beginPath();c.rect(cx*H,cy*H,H,H);c.clip();c.translate(cx*H,cy*H)});f();col.restore();al.restore()};
  const both=(l,f)=>{col.fillStyle=col.strokeStyle=g(l);f(col);al.fillStyle=al.strokeStyle='#fff';f(al)};
  const leaf=(x,y,a,L,W,l)=>{const p=c=>{c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(L*.45,-W,L,0);c.quadraticCurveTo(L*.45,W,0,0);c.fill();c.restore()};both(l,p);
    col.strokeStyle=g(l*.8);col.lineWidth=.8;col.beginPath();col.moveTo(x,y);col.lineTo(x+Math.cos(a)*L*.85,y+Math.sin(a)*L*.85);col.stroke()};
  [0,1].forEach(cy=>cell(0,cy,()=>{
    for(let i=0;i<9;i++){const a=i/9*6.28+r();both(.3,c=>{c.lineWidth=2;c.beginPath();c.moveTo(H/2,H/2);c.lineTo(H/2+Math.cos(a)*H*.36,H/2+Math.sin(a)*H*.36);c.stroke()})}
    const n=230;for(let i=0;i<n;i++){const t=i/n,a=r()*6.28,R=H*.4*Math.sqrt(r())*(.8+.2*Math.sin(a*3+cy*2)),x=H/2+Math.cos(a)*R,y=H/2+Math.sin(a)*R;leaf(x,y,a+(r()-.5)*2.4,15+r()*11,4.5+r()*3,.42+t*.38+r()*.2)}
  }));
  cell(1,0,()=>{ // 솔가지: 위(0)가 줄기 쪽, 아래(1)가 끝
    const twig=(x,y,a,L,lv)=>{const n=Math.round(L/2.2);for(let i=0;i<n;i++){const t=i/n,px=x+Math.cos(a)*L*t,py=y+Math.sin(a)*L*t;[-1,1].forEach(s=>{const b=a+s*(.55+r()*.45),q=(lv?13:15)*(1-t*.45)*(.7+r()*.5);both(.36+r()*.4+t*.18,c=>{c.lineWidth=1.9;c.beginPath();c.moveTo(px,py);c.lineTo(px+Math.cos(b)*q,py+Math.sin(b)*q);c.stroke()})})}
      both(.3,c=>{c.lineWidth=lv?1.6:3;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*L*.95,y+Math.sin(a)*L*.95);c.stroke()})};
    for(let i=0;i<11;i++){const t=i/11,y=8+t*H*.74,L=H*(.40*Math.sin(Math.PI*(.22+t*.68))+.05);[-1,1].forEach(s=>twig(H/2,y+r()*8,Math.PI/2-s*(.98-t*.35+r()*.15),L*(.85+r()*.25),1))}
    twig(H/2,2,Math.PI/2,H*.9,0)});
  cell(1,1,()=>{al.fillStyle='#fff';al.fillRect(0,0,H,H);col.fillStyle=g(.62);col.fillRect(0,0,H,H);
    for(let i=0;i<520;i++){const x=r()*H,y=r()*H,L=14+r()*46;col.strokeStyle=g(r()<.55?.28+r()*.2:.7+r()*.25);col.lineWidth=1+r()*3;col.beginPath();col.moveTo(x,y);col.quadraticCurveTo(x+(r()-.5)*9,y+L/2,x+(r()-.5)*7,y+L);col.stroke()}});
  // 투명한 곳도 잎 색을 갖게 색·투명도를 따로 그려 합친다 (멀리서 잎 가장자리에 검은 띠가 생기지 않게)
  const a=col.getImageData(0,0,N,N).data,b=al.getImageData(0,0,N,N).data,d=new Uint8Array(N*N*4);for(let i=0;i<d.length;i+=4){d[i]=a[i];d[i+1]=a[i+1];d[i+2]=a[i+2];d[i+3]=b[i]}
  const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=2;t.needsUpdate=true;return t})();
const TREE_TRUNK=TC(THEME.trees.trunk),TREE_BRANCH=TC(THEME.trees.branch);
function barkUV(g){const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,.53+u.getX(i)*.44,.53+u.getY(i)*.44);return g}
function trunkGeo(h,r0,r1,bend,seed){const g=new THREE.CylinderGeometry(r1,r0,h,8,5,true);g.translate(0,h/2,0);const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const y=p.getY(i),t=y/h,flare=1+.7*Math.pow(1-t,7);p.setX(i,p.getX(i)*flare*(1+.25*(fbm(p.getX(i)*30,y*8,seed)-.5))+bend*t*t);p.setZ(i,p.getZ(i)*flare*(1+.25*(fbm(p.getZ(i)*30,y*8,seed+3)-.5)))}
  g.computeVertexNormals();return barkUV(paint(g,(x,y,z,c)=>c.copy(TREE_TRUNK).multiplyScalar(1.75-.7*y/h)))}
function branchGeo(from,to,r){const d=to.clone().sub(from),L=d.length();const g=new THREE.CylinderGeometry(r*.4,r,L,5,1,true);g.translate(0,L/2,0);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0,1,0),d.normalize())));g.translate(from.x,from.y,from.z);
  return barkUV(paint(g,(x,y,z,c)=>c.copy(TREE_BRANCH).multiplyScalar(1.3)))}
// 잎 카드 모음. quad(네 점, 그림 칸, 색, 덩어리 가운데): 법선을 덩어리 바깥쪽으로 둬서 잎 뭉치가 둥글게 빛을 받는다
function leafCards(){const P=[],Nn=[],C=[],U=[];
  return{quad(q,cx,cy,cols,ctr){[[0,1,2],[0,2,3]].forEach(t=>t.forEach(i=>{const v=q[i],n=v.clone().sub(ctr);n.normalize();n.y+=.35;n.normalize();P.push(v.x,v.y,v.z);Nn.push(n.x,n.y,n.z);C.push(cols[i].r,cols[i].g,cols[i].b);const uv=[[0,0],[1,0],[1,1],[0,1]][i];const e=.008;U.push((cx+e+uv[0]*(1-2*e))/2,(cy+e+(q.v?q.v[i]:uv[1])*(1-2*e))/2)}))},
    geo(){const g=new THREE.BufferGeometry();[['position',P,3],['normal',Nn,3],['color',C,3],['uv',U,2]].forEach(([k,a,n])=>g.setAttribute(k,new THREE.Float32BufferAttribute(a,n)));return g}}}
const hsl=(h,s,l)=>new THREE.Color().setHSL(h,s,l);
// 소나무: 줄기 둘레로 끝이 처진 솔가지를 층층이
function makePine(seed){
  const R=k=>hash3(seed,k,3.7),TP=THEME.trees.pine,K=leafCards(),tiers=17;let n=0;
  for(let i=0;i<tiers;i++){const t=i/(tiers-1),y=.13+Math.pow(t,.92)*.8,len=(.31*Math.pow(1-t,.85)+.035)*(.88+R(i)*.24),cnt=Math.round(9-t*4),droop=.55-.6*t;
    for(let j=0;j<cnt;j++){n++;const a=j/cnt*6.283+i*2.4+(R(n+40)-.5)*.5,L=len*(.8+R(n+90)*.4),w=L*.5+.02,roll=(R(n+170)-.5)*1.5,c=Math.cos(a),s=Math.sin(a),hue=TP.hue+(R(n+130)-.5)*TP.hueVar*2;
      const at=(o,side,dy)=>V3(c*o-s*side*.85,y+dy+side*roll+(R(n+7)-.5)*.02,s*o+c*side*.85);
      const mid=-L*droop*.35,end=-L*droop,ctr=V3(0,y-.12,0),lo=TP.light,A=hsl(hue,TP.sat,lo*.95),M=hsl(hue,TP.sat,lo*(1.35+.25*t)),E=hsl(hue-.015,TP.sat,lo*(1.9+.35*t));
      const q1=[at(0,-w*.9,.01),at(0,w*.9,.01),at(L*.55,w,mid),at(L*.55,-w,mid)];q1.v=[0,0,.55,.55];K.quad(q1,1,0,[A,A,M,M],ctr);
      const q2=[at(L*.55,-w,mid),at(L*.55,w,mid),at(L,w*.9,end),at(L,-w*.9,end)];q2.v=[.55,.55,1,1];K.quad(q2,1,0,[M,M,E,E],ctr)}}
  for(let j=0;j<3;j++){const a=j/3*3.14,c=Math.cos(a)*.022,s=Math.sin(a)*.022,cc=hsl(TP.hue,TP.sat,TP.light*2);K.quad([V3(-c,.9,-s),V3(c,.9,s),V3(c,1.03,s),V3(-c,1.03,-s)],1,0,[cc,cc,cc,cc],V3(0,.85,0))}
  return mergeGeos([trunkGeo(.95,.02,.004,0,seed),K.geo()]);
}
// 활엽수: 굽은 줄기 + 가지 + 잎 뭉치
function makeBroad(seed){
  const R=k=>hash3(seed,k,7.3),TB=THEME.trees.broad,K=leafCards(),bend=(R(1)-.5)*.07,parts=[trunkGeo(.56,.026,.013,bend,seed)],mid=V3(bend,.66,0),blobs=8;let n=0;
  for(let i=0;i<blobs;i++){const a=i/(blobs-1)*6.283+R(i+20)*.7,top=i===0,rr=top?.02:.15+R(i+30)*.1,ctr=V3(bend+Math.cos(a)*rr,top?.84:.5+R(i+40)*.26,Math.sin(a)*rr),rad=.105+R(i+50)*.09;
    if(i<6)parts.push(branchGeo(V3(bend*.6,.36+R(i+3)*.12,0),ctr,.0095));
    const hue=TB.hue+R(i+60)*TB.hueVar;
    for(let j=0;j<19;j++){n++;const u=1-2*(j+.5)/19,ph=j*2.4+R(n)*.8,q=Math.sqrt(1-u*u),dir=V3(Math.cos(ph)*q,u,Math.sin(ph)*q);
      const pos=ctr.clone().add(V3(dir.x*rad,dir.y*rad*.78,dir.z*rad)),sz=.08+R(n+200)*.08;
      const nrm=dir.clone().add(V3(R(n+300)-.5,R(n+400)-.3,R(n+500)-.5).multiplyScalar(1.3)).normalize(),ax=V3(0,1,0).cross(nrm);if(ax.length()<.1)ax.set(1,0,0);ax.normalize();const ay=nrm.clone().cross(ax),ro=R(n+600)*6.28,X=ax.clone().multiplyScalar(Math.cos(ro)).addScaledVector(ay,Math.sin(ro)),Y=nrm.clone().cross(X);
      const pt=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>pos.clone().addScaledVector(X,x*sz).addScaledVector(Y,y*sz));
      // 나무 안쪽·아래쪽은 어둡게, 위·바깥은 밝게
      const cs=pt.map(v=>{const o=clamp(v.distanceTo(mid)/.34,0,1),up=clamp((v.y-.42)/.5,0,1);return hsl(hue+(R(n+700)-.5)*.02,TB.sat,TB.light*(.62+.75*o*o+.75*up+.25*dir.y))});
      K.quad(pt,0,n%2,cs,ctr.clone().lerp(mid,.55))}}
  parts.push(K.geo());return mergeGeos(parts);
}
const TREE_KINDS=[];
// 잎 테두리: MSAA로 부드럽게(alphaToCoverage). 화면 투명도에는 영향이 없게 알파는 더하기만 한다
const treeMat=new THREE.MeshLambertMaterial({map:TREE_TEX,vertexColors:true,side:THREE.DoubleSide,alphaToCoverage:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor});
const leafShader=(hard)=>s=>{s.fragmentShader=s.fragmentShader.replace(/gl_FrontFacing/g,'true').replace('#include <map_fragment>',`#include <map_fragment>
  {vec2 px=vUv*512.;float lod=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px)))));float a=diffuseColor.a*(1.+lod*.28);
   ${hard?'if(a<.5)discard;diffuseColor.a=1.;':'a=(a-.5)/max(fwidth(a),.0001)+.5;if(a<.02)discard;diffuseColor.a=min(a,1.);'}}`)};
treeMat.onBeforeCompile=leafShader(false);
for(let i=0;i<3;i++)TREE_KINDS.push({geo:makePine(i*13+1),pine:true});
for(let i=0;i<3;i++)TREE_KINDS.push({geo:makeBroad(i*17+5),pine:false});
/* 먼 숲: 위 나무 6종을 켤 때 한 번 찍어 둔 그림을, 늘 카메라를 보는 판 1장(삼각형 2개)에 붙인다 */
const FAR_GEO=TREE_KINDS.map((k,i)=>{const g=new THREE.PlaneGeometry(1,1.1);g.translate(0,.53,0);const u=g.attributes.uv;for(let j=0;j<u.count;j++)u.setX(j,(i+.01+u.getX(j)*.98)/6);return g});
const farMat=(()=>{
  const W=256,Hh=282,rt=new THREE.WebGLRenderTarget(W*6,Hh,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter});
  const sc=new THREE.Scene(),S=THEME.sky,cam=new THREE.OrthographicCamera(-3,3,1.08,-.02,.1,10);cam.position.z=5;
  sc.add(new THREE.HemisphereLight(TC(S.hemiSky),TC(S.hemiGround),S.hemiPower));const l=new THREE.DirectionalLight(TC(S.sun),S.sunPower);l.position.copy(SUN_DIR);sc.add(l);
  const m=new THREE.MeshLambertMaterial({map:TREE_TEX,vertexColors:true,side:THREE.DoubleSide});m.onBeforeCompile=leafShader(true);m.customProgramCacheKey=()=>'tree-shot';
  TREE_KINDS.forEach((k,i)=>{const o=new THREE.Mesh(k.geo,m);o.position.x=i-2.5;o.rotation.y=i;sc.add(o)});
  renderer.setRenderTarget(rt);renderer.setClearColor(0x000000,0);renderer.clear();renderer.render(sc,cam);renderer.setRenderTarget(null);m.dispose();
  const f=new THREE.MeshBasicMaterial({map:rt.texture,fog:true});
  f.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`vec4 wp=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);vec3 vd=cameraPosition-wp.xyz;vec2 rt2=normalize(vec2(vd.z,-vd.x));
  wp.xz+=rt2*position.x*length(instanceMatrix[0].xyz);wp.y+=position.y*length(instanceMatrix[1].xyz);vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','vec4 tc=texture2D(map,vUv);diffuseColor.rgb*=tc.rgb/max(tc.a,.02);if(tc.a<.4)discard;')};
  return f})();
// 깃발 천 텍스처 (홀 번호)
function flagTexture(n){const c=document.createElement('canvas');c.width=256;c.height=170;const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,256,0);const F=THEME.flag;g.addColorStop(0,F.cloth[0]);g.addColorStop(1,F.cloth[1]);x.fillStyle=g;x.fillRect(0,0,256,170);
  x.fillStyle='rgba(0,0,0,.12)';x.fillRect(0,0,14,170);
  x.fillStyle=F.numberCircle;x.beginPath();x.arc(132,85,52,0,7);x.fill();x.fillStyle=F.number;x.font='bold 70px "Black Han Sans",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(n,132,90);
  const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t}
let flagCloth=null;

