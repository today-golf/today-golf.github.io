/* ── 자연물: 나무·산·깃발 ── */
function hash3(x,y,z){let h=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return h-Math.floor(h)}
function vnoise(x,y,z){const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z),fx=x-ix,fy=y-iy,fz=z-iz;const u=t=>t*t*(3-2*t);let r=0;
  for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++){r+=hash3(ix+a,iy+b,iz+c)*(a?u(fx):1-u(fx))*(b?u(fy):1-u(fy))*(c?u(fz):1-u(fz))}return r}
function fbm(x,y,z){return vnoise(x,y,z)*.6+vnoise(x*2.1,y*2.1,z*2.1)*.3+vnoise(x*4.3,y*4.3,z*4.3)*.1}
function mergeGeos(list){
  let n=0;const parts=list.map(g=>{const ng=g.index?g.toNonIndexed():g;if(!ng.getAttribute('color')){const c=new Float32Array(ng.attributes.position.count*3).fill(1);ng.setAttribute('color',new THREE.BufferAttribute(c,3))}n+=ng.attributes.position.count;return ng});
  const P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3);let o=0;
  parts.forEach(g=>{P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);C.set(g.attributes.color.array,o*3);o+=g.attributes.position.count});
  const out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.BufferAttribute(P,3));out.setAttribute('normal',new THREE.BufferAttribute(N,3));out.setAttribute('color',new THREE.BufferAttribute(C,3));return out}
function smoothN(g){if(g.index)g=g.toNonIndexed();const p=g.attributes.position,map=new Map(),acc=[];g.computeVertexNormals();const n=g.attributes.normal;
  for(let i=0;i<p.count;i++){const k=Math.round(p.getX(i)*1e4)+','+Math.round(p.getY(i)*1e4)+','+Math.round(p.getZ(i)*1e4);let a=map.get(k);if(!a){a=[0,0,0];map.set(k,a)}a[0]+=n.getX(i);a[1]+=n.getY(i);a[2]+=n.getZ(i);acc.push(a)}
  for(let i=0;i<p.count;i++){const a=acc[i],l=Math.hypot(a[0],a[1],a[2])||1;n.setXYZ(i,a[0]/l,a[1]/l,a[2]/l)}return g}
function paint(g,fn){const p=g.attributes.position,c=new Float32Array(p.count*3),col=new THREE.Color();for(let i=0;i<p.count;i++){fn(p.getX(i),p.getY(i),p.getZ(i),col);c[i*3]=col.r;c[i*3+1]=col.g;c[i*3+2]=col.b}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g}
const TREE_TRUNK=TC(THEME.trees.trunk),TREE_BRANCH=TC(THEME.trees.branch);
function trunkGeo(h,r0,r1,bend,seed){const g=new THREE.CylinderGeometry(r1,r0,h,9,6,true);g.translate(0,h/2,0);const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const y=p.getY(i),t=y/h;p.setX(i,p.getX(i)*(1+.25*(fbm(p.getX(i)*30,y*8,seed)-.5))+bend*t*t);p.setZ(i,p.getZ(i)*(1+.25*(fbm(p.getZ(i)*30,y*8,seed+3)-.5)))}
  g.computeVertexNormals();return paint(g,(x,y,z,c)=>{const n=fbm(x*40,y*12,z*40+seed);const b=TREE_TRUNK;c.setRGB(b.r+.12*n,b.g+.08*n,b.b+.05*n)})}
function branchGeo(from,to,r){const d=to.clone().sub(from),L=d.length();const g=new THREE.CylinderGeometry(r*.55,r,L,6,1,true);g.translate(0,L/2,0);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0,1,0),d.normalize())));g.translate(from.x,from.y,from.z);
  return paint(g,(x,y,z,c)=>c.copy(TREE_BRANCH))}
// 소나무: 끝이 처진 가지 층을 여러 겹
function makePine(seed){
  const parts=[trunkGeo(.42,.022,.008,0,seed)];const tiers=6+Math.floor(hash3(seed,1,2)*3);
  for(let i=0;i<tiers;i++){
    const t=i/(tiers-1),y0=.16+t*.7,r=.36*Math.pow(1-t*.88,1.05)+.04,h=.2+.06*(1-t);
    const g=new THREE.ConeGeometry(r,h,18,4,true);g.translate(0,y0+h/2,0);const p=g.attributes.position;
    for(let k=0;k<p.count;k++){const x=p.getX(k),y=p.getY(k),z=p.getZ(k),a=Math.atan2(z,x),rr=Math.hypot(x,z),edge=rr/r;
      const jag=1+.28*(fbm(Math.cos(a)*3+i,Math.sin(a)*3,seed)-.5)+.12*Math.sin(a*9+i*2+seed);
      const droop=edge>.8?-(.045+.05*hash3(Math.round(a*9),i,seed))*edge:0;
      p.setX(k,x*jag);p.setZ(k,z*jag);p.setY(k,y+droop)}
    smoothN(g);
    paint(g,(x,y,z,c)=>{const rr=Math.hypot(x,z),inner=1-Math.min(1,rr/r),n=fbm(x*14,y*14,z*14+seed);const TP=THEME.trees.pine,lt=TP.light+.07*n+.04*vnoise(x*50,y*50,z*50)+.05*t-.05*inner+(y-y0)/h*.03;c.setHSL(TP.hue+TP.hueVar*n,TP.sat,lt)});
    parts.push(g);
  }
  return mergeGeos(parts);
}
// 활엽수: 굽은 줄기 + 가지 + 울퉁불퉁한 잎 덩어리
function makeBroad(seed){
  const R=k=>hash3(seed,k,7.3);
  const parts=[trunkGeo(.5,.026,.014,(R(1)-.5)*.06,seed)];
  const top=V3(0,.46,0);
  for(let b=0;b<4;b++){const a=b/4*Math.PI*2+R(b)*1.2,to=V3(Math.cos(a)*.18,.62+R(b+9)*.12,Math.sin(a)*.18);parts.push(branchGeo(top.clone().add(V3(0,-.06*R(b+3),0)),to,.011))}
  const blobs=8+Math.floor(R(2)*3);
  for(let i=0;i<blobs;i++){
    const a=i/blobs*Math.PI*2+R(i+20)*.8,rr=i===0?0:.1+R(i+30)*.16,cy=.6+(i===0?.2:R(i+40)*.24);
    const c=V3(Math.cos(a)*rr,cy,Math.sin(a)*rr),rad=.17+R(i+50)*.1;
    const g=new THREE.IcosahedronGeometry(rad,2);const p=g.attributes.position;
    for(let k=0;k<p.count;k++){const v=V3(p.getX(k),p.getY(k),p.getZ(k)),nv=v.clone().normalize();
      const d=1+.32*(fbm(nv.x*2.6+i,nv.y*2.6,nv.z*2.6+seed)-.5)+.1*(vnoise(nv.x*9,nv.y*9,nv.z*9+i)-.5);
      v.multiplyScalar(d);if(v.y<-rad*.55)v.y=-rad*.55+(v.y+rad*.55)*.4;p.setXYZ(k,v.x+c.x,v.y+c.y,v.z+c.z)}
    smoothN(g);
    const TB=THEME.trees.broad,hue=TB.hue+R(i+60)*TB.hueVar;
    paint(g,(x,y,z,col)=>{const ny=(y-c.y)/rad,n=fbm(x*16,y*16,z*16+seed),f=vnoise(x*60,y*60,z*60);col.setHSL(hue+.025*n,TB.sat,TB.light+.08*n+.06*f+.08*Math.max(0,ny)+.05*(cy-.68))});
    parts.push(g);
  }
  return mergeGeos(parts);
}
const TREE_KINDS=[];const treeMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
for(let i=0;i<3;i++)TREE_KINDS.push({geo:makePine(i*13+1),pine:true});
for(let i=0;i<3;i++)TREE_KINDS.push({geo:makeBroad(i*17+5),pine:false});
// 먼 산 능선 (안개에 묻히지 않게 별도 색)
{
  const ring=new THREE.Group();
  for(let L=0;L<2;L++){const segs=180,R0=900+L*450,h0=L?150:85;const g=new THREE.BufferGeometry(),pos=[],col=[];
    const MC=L?THEME.mountains.far:THEME.mountains.near,base=TC(MC[0]),topc=TC(MC[1]);
    for(let i=0;i<=segs;i++){const a=i/segs*Math.PI*2,hh=h0*(.35+.65*fbm(Math.cos(a)*3+L*5,Math.sin(a)*3,L*2))+h0*.3*Math.max(0,Math.sin(a*3+L));
      pos.push(Math.cos(a)*R0,-20,Math.sin(a)*R0, Math.cos(a)*R0,hh,Math.sin(a)*R0);col.push(base.r,base.g,base.b,topc.r,topc.g,topc.b)}
    const idx=[];for(let i=0;i<segs;i++){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,fog:false,side:THREE.DoubleSide,depthWrite:false}));m.renderOrder=-2;m.frustumCulled=false;ring.add(m)}
  scene.add(ring);G.mountains=ring;
}
// 깃발 천 텍스처 (홀 번호)
function flagTexture(n){const c=document.createElement('canvas');c.width=256;c.height=170;const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,256,0);const F=THEME.flag;g.addColorStop(0,F.cloth[0]);g.addColorStop(1,F.cloth[1]);x.fillStyle=g;x.fillRect(0,0,256,170);
  x.fillStyle='rgba(0,0,0,.12)';x.fillRect(0,0,14,170);
  x.fillStyle=F.numberCircle;x.beginPath();x.arc(132,85,52,0,7);x.fill();x.fillStyle=F.number;x.font='bold 70px "Black Han Sans",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(n,132,90);
  const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t}
let flagCloth=null;

