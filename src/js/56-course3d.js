/* 코스 3D */
function buildScene(){
  const C=G.course;
  if(courseGroup){scene.remove(courseGroup);courseGroup.traverse(o=>{if(o.userData.shared){o.dispose();return}if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();if(o.userData.mask)o.userData.mask.dispose();o.material.dispose()}})}
  courseGroup=new THREE.Group();scene.add(courseGroup);
  // 먼 숲 자리: 코스 양옆 + 그린 뒤 (보이기만 하고 공과는 무관)
  {const L=C.roughLine,e=L[L.length-1],b=L[L.length-6],ea=Math.atan2(e.y-b.y,e.x-b.x),n=THEME.trees.farCount;C.far=[];
   for(let i=0;i<n;i++){const t={r:R(4,8),c:Math.random(),far:1};
     if(i<n*THEME.trees.farBehind){const a=ea+R(-1.35,1.35),d=C.roughHalf+R(10,130);t.x=e.x+Math.cos(a)*d;t.y=e.y+Math.sin(a)*d}
     else{const a=L[Math.floor(Math.random()*L.length)],s=Math.random()<.5?-1:1;t.x=a.x+s*(C.roughHalf+R(60,240));t.y=a.y+R(-30,30)}
     C.far.push(t)}}
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;C.roughLine.forEach(p=>{x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)});
  const m=C.roughHalf+90;x0-=m;x1+=m;y0-=m;y1+=m;const w=x1-x0,h=y1-y0;
  const ppm=Math.min(2048/w,4096/h,9);
  const cvs=document.createElement('canvas');cvs.width=Math.ceil(w*ppm);cvs.height=Math.ceil(h*ppm);
  drawTop(cvs.getContext('2d'),{x:(x0+x1)/2,y:(y0+y1)/2,s:ppm,W:cvs.width,H:cvs.height},{tex:true});
  const tex=new THREE.CanvasTexture(cvs);tex.anisotropy=renderer.capabilities.getMaxAnisotropy();
  const mc=document.createElement('canvas');mc.width=Math.ceil(cvs.width/2);mc.height=Math.ceil(cvs.height/2);
  drawShortMask(mc.getContext('2d'),{x:(x0+x1)/2,y:(y0+y1)/2,s:ppm/2,W:mc.width,H:mc.height});const mask=new THREE.CanvasTexture(mc);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(cvs.width/ppm,cvs.height/ppm),groundMaterial(tex,mask));
  ground.receiveShadow=true;ground.userData.mask=mask;
  ground.rotation.x=-Math.PI/2;ground.position.set(x0+cvs.width/ppm/2,0,y0+cvs.height/ppm/2);courseGroup.add(ground);
  // 나무: 코스 옆은 잎이 보이는 나무, 먼 숲은 판 1장짜리 (둘 다 인스턴싱)
  const col=new THREE.Color();
  [[C.trees,false],[C.far,true]].forEach(([trees,far])=>{const buckets=TREE_KINDS.map(()=>[]);
    trees.forEach((t,i)=>buckets[(isPine(t)?0:3)+Math.floor(hash3(i,t.x,t.y)*3)].push(t));
    buckets.forEach((list,k)=>{if(!list.length)return;const im=new THREE.InstancedMesh(far?FAR_GEO[k]:TREE_KINDS[k].geo,far?farMat:treeMat,list.length);im.userData.shared=true;
      list.forEach((t,i)=>{const S=t.r*(TREE_KINDS[k].pine?3.6:3.1)*(.82+hash3(i,k,5)*.36),sx=S*(.8+hash3(i,k,1)*.42);_q.setFromAxisAngle(V3(0,1,0),far?0:hash3(i,k,2)*6.28);_m4.compose(V3(t.x,0,t.y),_q,V3(sx,S,sx));im.setMatrixAt(i,_m4);const tn=THEME.trees.tint,v=tn[0]+t.c*(tn[1]-tn[0]);col.setRGB(v*(.94+hash3(i,k,4)*.12),v*(.97+hash3(i,k,3)*.06),v*.95);im.setColorAt(i,col)});
      _q.identity();im.frustumCulled=false;courseGroup.add(im)})});
  // 핀 (줄무늬 깃대 + 펄럭이는 홀 번호 깃발 + 컵)
  const pinG=new THREE.Group();
  const poleG=new THREE.CylinderGeometry(.013,.015,2.3,12,46);poleG.translate(0,1.15,0);
  const PS=THEME.flag.poleStripes.map(TC);paint(poleG,(x,y,z,c)=>c.copy(PS[Math.floor(y/THEME.flag.stripeLen)%2?0:1]));
  const poleM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.05});
  pinG.add(new THREE.Mesh(poleG,poleM));
  const knob=new THREE.Mesh(new THREE.SphereGeometry(.022,12,8),new THREE.MeshStandardMaterial({color:TC(THEME.flag.knob),roughness:.3,metalness:.6}));knob.position.y=2.31;pinG.add(knob);
  flagPivot=new THREE.Group();flagPivot.position.y=2.29;pinG.add(flagPivot);
  const cg2=new THREE.PlaneGeometry(.62,.42,16,8);cg2.translate(.31,-.21,0);
  const ftex=flagTexture(G.hi+1),btex=ftex.clone();btex.wrapS=THREE.RepeatWrapping;btex.repeat.x=-1;btex.offset.x=1;btex.needsUpdate=true;
  flagCloth=new THREE.Mesh(cg2,new THREE.MeshStandardMaterial({map:ftex,side:THREE.FrontSide,roughness:.85}));flagCloth.userData.base=Float32Array.from(cg2.attributes.position.array);flagPivot.add(flagCloth);
  flagPivot.add(new THREE.Mesh(cg2,new THREE.MeshStandardMaterial({map:btex,side:THREE.BackSide,roughness:.85})));
  const liner=new THREE.Mesh(new THREE.RingGeometry(.072,.1,28),new THREE.MeshBasicMaterial({color:TC(THEME.flag.cupLiner)}));liner.rotation.x=-Math.PI/2;liner.position.y=.014;pinG.add(liner);
  const cup=new THREE.Mesh(new THREE.CircleGeometry(.072,24),new THREE.MeshBasicMaterial({color:TC(THEME.flag.cup)}));cup.rotation.x=-Math.PI/2;cup.position.y=.015;pinG.add(cup);
  castShadows(pinG);pinG.position.set(C.pin.x,0,C.pin.y);courseGroup.add(pinG);
  // 그린 경사 화살표
  {const S=C.slope,n=Math.max(1,Math.round(S.m*10)),L=.7+n*.25;const sh=new THREE.Shape();sh.moveTo(-L,-.11);sh.lineTo(L-.35,-.11);sh.lineTo(L-.35,-.32);sh.lineTo(L+.2,0);sh.lineTo(L-.35,.32);sh.lineTo(L-.35,.11);sh.lineTo(-L,.11);sh.closePath();
   const ag=new THREE.ShapeGeometry(sh),am=new THREE.MeshBasicMaterial({color:TC(THEME.course.slopeArrow),transparent:true,opacity:THEME.course.slopeArrowOpacity,depthWrite:false});
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const q={x:C.green.x+i*C.green.r*.36,y:C.green.y+j*C.green.r*.36};if(dist(q,C.green)>C.green.r*.85||dist(q,C.pin)<1.5)continue;
     const g=new THREE.Group();g.position.set(q.x,.03,q.y);g.rotation.y=Math.atan2(-S.y,S.x);const m=new THREE.Mesh(ag,am);m.rotation.x=-Math.PI/2;g.add(m);courseGroup.add(g)}}
  // 티 마커 · 거리 말뚝
  [-3,3].forEach(x=>{const s=new THREE.Mesh(new THREE.SphereGeometry(.1,10,8),new THREE.MeshLambertMaterial({color:TC(THEME.course.teeMarker)}));s.position.set(x,.14,-1.5);courseGroup.add(s)});
  C.markers.forEach(mk=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.7,8),new THREE.MeshLambertMaterial({color:new THREE.Color(mk.c)}));p.position.set(mk.x,.35,mk.y);courseGroup.add(p)});
}

