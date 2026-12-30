/* 골퍼 — 스켈레톤 + 스킨드 메시 (이음새 없는 몸) */
const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
function limbGeo(len,r1,r2,seg){
  const pts=[],n=7;
  for(let i=0;i<=n;i++){const a=-Math.PI/2+i/n*Math.PI/2;pts.push(new THREE.Vector2(Math.max(1e-4,Math.cos(a)*r2),-len+Math.sin(a)*r2))}
  for(let i=1;i<=n;i++){const a=i/n*Math.PI/2;pts.push(new THREE.Vector2(Math.max(1e-4,Math.cos(a)*r1),Math.sin(a)*r1))}
  return new THREE.LatheGeometry(pts,seg||16);
}
function ik(S,T,a,b,pole){
  const v=T.clone().sub(S);let d=v.length();const u=v.multiplyScalar(1/d);
  d=clamp(d,Math.abs(a-b)+1e-3,a+b-1e-3);
  const ca=(a*a+d*d-b*b)/(2*a*d),sa=Math.sqrt(Math.max(0,1-ca*ca));
  const w=pole.clone().addScaledVector(u,-pole.dot(u)).normalize();
  return{E:S.clone().addScaledVector(u,a*ca).addScaledVector(w,a*sa),H:S.clone().addScaledVector(u,d)};
}
/* 단면(링)들을 이어 붙여 스킨 가중치가 들어간 몸통/팔다리 만들기 */
const RING=28;
function loft(parts){
  const pos=[],idx=[],si=[],sw=[];
  const pushV=(p,ws)=>{pos.push(p.x,p.y,p.z);const w=ws.slice().sort((a,b)=>b[1]-a[1]).slice(0,4);let t=0;w.forEach(x=>t+=x[1]);for(let k=0;k<4;k++){si.push(w[k]?w[k][0]:0);sw.push(w[k]?w[k][1]/t:0)}};
  parts.forEach(P=>{
    const S=P.secs,base=pos.length/3;
    S.forEach((s,i)=>{for(let k=0;k<RING;k++){const a=k/RING*Math.PI*2,c=Math.cos(a),sn=Math.sin(a),e=2/(s.e||2);
      const x=Math.sign(c)*Math.pow(Math.abs(c),e)*s.r1,z=Math.sign(sn)*Math.pow(Math.abs(sn),e)*s.r2;
      const p=s.p.clone().addScaledVector(s.u,x).addScaledVector(s.v,z);pushV(p,P.w(i,p,S.length))}});
    for(let i=0;i<S.length-1;i++)for(let k=0;k<RING;k++){const a=base+i*RING+k,b=base+i*RING+(k+1)%RING,c=a+RING,d=b+RING;idx.push(a,c,b,b,c,d)}
    // 양 끝 마개
    const prog=S[S.length-1].p.clone().sub(S[0].p).normalize();
    [[0,-1],[S.length-1,1]].forEach(([i,dir])=>{const s=S[i];const cp=s.p.clone().addScaledVector(prog,dir*Math.min(s.r1,s.r2)*.55);
      const ci=pos.length/3;pushV(cp,P.w(i,cp,S.length));
      for(let k=0;k<RING;k++){const a=base+i*RING+k,b=base+i*RING+(k+1)%RING;if(dir>0)idx.push(b,a,ci);else idx.push(a,b,ci)}});
  });
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sw,4));
  g.setIndex(idx);g.computeVertexNormals();return g;
}
const vsec=(y,w,d,z,e)=>({p:V3(0,y,z||0),u:V3(1,0,0),v:V3(0,0,1),r1:w,r2:d,e:e||2});
function lsecs(A,B,rs,e){const dir=B.clone().sub(A),L=dir.length();dir.normalize();
  const u=Math.abs(dir.y)>.9?V3(1,0,0).addScaledVector(dir,-dir.x).normalize():V3(0,1,0).addScaledVector(dir,-dir.y).normalize();
  const v=u.clone().cross(dir).normalize();
  return rs.map(([t,r,r2])=>({p:A.clone().addScaledVector(dir,t*L),u,v,r1:r,r2:r2||r,e:e||2,t}))}

const CLUB_LEN={'1W':1.12,'3W':1.06,'5I':.97,'7I':.94,'9I':.91,'PW':.9,'SW':.89,'PT':.86};
const BALL_X={'1W':.11,'3W':.08,'5I':.04,'7I':.02,'9I':0,'PW':0,'SW':0,'PT':.04};
// 클럽 금속에 비치는 풍경(위 하늘, 아래 잔디)과 페이스 홈 그림. 켤 때 작게 그린다
const CLUB_ENV=(()=>{const S=THEME.sky,f=k=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
  if(k===2)x.fillStyle=S.top;else if(k===3)x.fillStyle=THEME.course.fairway;else{const g=x.createLinearGradient(0,0,0,64);g.addColorStop(0,S.top);g.addColorStop(.3,'#ffffff');g.addColorStop(.49,S.bottom);g.addColorStop(.52,THEME.trees.trunk);g.addColorStop(.62,THEME.course.rough);g.addColorStop(1,THEME.course.fairway);x.fillStyle=g}
  x.fillRect(0,0,64,64);return c};const t=new THREE.CubeTexture([0,1,2,3,4,5].map(f));t.needsUpdate=true;return t})();
const CLUB_FACE=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,64,64);x.fillStyle='#8a8d92';for(let y=6;y<60;y+=6)x.fillRect(10,y,44,1.6);const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t})();
const ADIR={1:V3(.07,-1,0).normalize(),[-1]:V3(-.07,-1,0).normalize()};
class Golfer{
  constructor(){
    const S=(c,r,sk)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:0,skinning:!!sk});
    this.mShirt=S(0xffffff,.82,1);this.mShirtR=S(0xffffff,.82);this.mPants=S(0x2b3448,.85,1);this.mSkin=S(0xf0c39e,.72,1);this.mSkinR=S(0xf0c39e,.72);
    this.mCap=S(0x2f8a4a,.7);this.mShoe=S(0xf6f6f6,.5);this.mSole=S(0x30343a,.8);this.mGlove=S(0xfbfbfb,.6);this.mBelt=S(0x1d1f24,.4);this.mHair=S(0x2b211b,.9);this.mBuckle=new THREE.MeshStandardMaterial({color:0xd8dde2,roughness:.25,metalness:.9});
    const root=this.root=new THREE.Group();
    // ── 뼈대 (기본 자세: 똑바로 서서 팔을 내린 자세)
    const R={base:V3(0,0,0),hips:V3(0,1.045,0),spine:V3(0,1.105,0),chest:V3(0,1.30,0),neck:V3(0,1.58,0),head:V3(0,1.745,.03),
      thL:V3(.095,.975,0),shL:V3(.095,.525,0),ftL:V3(.095,.085,0),thR:V3(-.095,.975,0),shR:V3(-.095,.525,0),ftR:V3(-.095,.085,0)};
    [[1,'L'],[-1,'R']].forEach(([s,n])=>{R['ua'+n]=V3(s*.17,1.575,0);R['fa'+n]=R['ua'+n].clone().addScaledVector(ADIR[s],.31);R['hd'+n]=R['fa'+n].clone().addScaledVector(ADIR[s],.29)});
    const PAR={hips:'base',spine:'hips',chest:'spine',neck:'chest',head:'neck',uaL:'chest',faL:'uaL',hdL:'faL',uaR:'chest',faR:'uaR',hdR:'faR',thL:'hips',shL:'thL',ftL:'shL',thR:'hips',shR:'thR',ftR:'shR'};
    this.REST=R;this.PAR=PAR;
    const names=Object.keys(R),B={},I={};
    names.forEach((n,i)=>{const b=new THREE.Bone();b.name=n;B[n]=b;I[n]=i});
    names.forEach(n=>{if(n==='base')return;B[PAR[n]].add(B[n]);B[n].position.copy(R[n]).sub(R[PAR[n]])});
    this.B=B;
    // ── 가중치 도우미
    const W=(...a)=>a.filter(x=>x[1]>1e-4).map(([n,w])=>[I[n],w]);
    const mix=(a,b,t)=>W([a,1-t],[b,t]);
    // ── 셔츠 (몸통 + 소매)
    const torso={secs:[vsec(1.0,.148,.112),vsec(1.07,.152,.113),vsec(1.15,.149,.108,0,2.2),vsec(1.25,.158,.114,.005,2.3),vsec(1.35,.172,.122,.012,2.5),vsec(1.44,.186,.124,.01,2.6),vsec(1.51,.197,.116,.004,2.8),vsec(1.56,.196,.104,0,2.8),vsec(1.595,.175,.09,0,2.6),vsec(1.625,.12,.072,0,2.2),vsec(1.64,.07,.058)],
      w:(i,p)=>{const y=p.y;let ws;
        if(y<1.12)ws=[['hips',1]];else if(y<1.22){const t=ss(1.12,1.22,y);ws=[['hips',1-t],['spine',t]]}else{const t=ss(1.22,1.38,y);ws=[['spine',1-t],['chest',t]]}
        const ax=Math.abs(p.x),k=ss(.11,.2,ax)*ss(1.43,1.56,y)*.6;
        if(k>0){ws=ws.map(([n,w])=>[n,w*(1-k)]);ws.push([p.x>0?'uaL':'uaR',k])}
        return W(...ws)}};
    const sleeves=[1,-1].map(s=>{const n=s>0?'L':'R',A=R['ua'+n].clone().addScaledVector(ADIR[s],-.06).add(V3(-s*.02,0,0)),Bp=R['ua'+n].clone().addScaledVector(ADIR[s],.15);
      return{secs:lsecs(A,Bp,[[0,.06,.055],[.25,.074,.068],[.6,.072,.066],[.92,.068,.063],[1,.066,.061]]),w:(i,p,N)=>{const t=i/(N-1);return mix('chest','ua'+n,ss(0,.42,t))}}});
    const collar={secs:lsecs(V3(0,1.585,.0),V3(0,1.66,.012),[[0,.074,.064],[.6,.064,.056],[1,.06,.053]]),w:(i,p,N)=>mix('chest','neck',i/(N-1)*.6)};
    // ── 피부 (목 + 팔)
    const neck={secs:lsecs(V3(0,1.6,.005),V3(0,1.75,.03),[[0,.052,.05],[.5,.049,.047],[1,.047,.045]]),w:(i,p,N)=>mix('chest','head',ss(.25,.85,i/(N-1)))};
    const arms=[1,-1].map(s=>{const n=s>0?'L':'R',A=R['ua'+n].clone().addScaledVector(ADIR[s],-.02),Bp=R['hd'+n].clone().addScaledVector(ADIR[s],.012);
      return{secs:lsecs(A,Bp,[[0,.05],[.12,.051,.049],[.3,.046,.043],[.45,.041,.039],[.52,.039,.037],[.6,.043,.04],[.72,.04,.036],[.9,.034,.03],[1,.031,.027]]),
        w:(i,p,N)=>{const d=p.clone().sub(R['ua'+n]).dot(ADIR[s]);if(d<.27)return W(['ua'+n,1]);if(d<.35){const t=ss(.27,.35,d);return mix('ua'+n,'fa'+n,t)}return W(['fa'+n,1])}}});
    // ── 바지 (골반 + 다리)
    const pelvis={secs:[vsec(.89,.11,.09),vsec(.93,.152,.108),vsec(.99,.163,.115,0,2.3),vsec(1.06,.166,.123,0,2.2),vsec(1.11,.162,.12,0,2.2),vsec(1.13,.158,.117)],w:()=>W(['hips',1])};
    const legs=[1,-1].map(s=>{const n=s>0?'L':'R',x=s*.095;
      return{secs:lsecs(V3(x,1.04,0),V3(x,.07,0),[[0,.08,.08],[.08,.086,.084],[.25,.083,.083],[.4,.074,.075],[.5,.063,.066],[.56,.062,.064],[.7,.058,.06],[.86,.05,.052],[.96,.048,.05],[1,.047,.049]]),
        w:(i,p)=>{const y=p.y;if(y>.9){const t=ss(1.0,.9,y);return mix('hips','th'+n,t)}const t=ss(.56,.49,y);return mix('th'+n,'sh'+n,t)}}});
    // ── 스킨드 메시 생성
    const mk=(parts,mat)=>{const m=new THREE.SkinnedMesh(loft(parts),mat);m.frustumCulled=false;root.add(m);return m};
    const mShirtMesh=mk([torso,collar,...sleeves],this.mShirt);
    const mSkinMesh=mk([neck,...arms],this.mSkin);
    const mPantsMesh=mk([pelvis,...legs],this.mPants);
    mShirtMesh.add(B.base);
    root.updateMatrixWorld(true);
    this.skeleton=new THREE.Skeleton(names.map(n=>B[n]));
    [mShirtMesh,mSkinMesh,mPantsMesh].forEach(m=>m.bind(this.skeleton,new THREE.Matrix4()));
    // ── 단단한 부품 (뼈에 붙임)
    const add=(bone,geo,mat,p,sc,rot)=>{const m=new THREE.Mesh(geo,mat);m.position.copy(p);if(sc)m.scale.copy(sc);if(rot)m.rotation.set(rot[0],rot[1],rot[2]);m.frustumCulled=false;B[bone].add(m);return m};
    // 벨트
    add('hips',new THREE.TorusGeometry(.163,.017,8,32),this.mBelt,V3(0,.06,0),V3(1.03,1.03,1),[Math.PI/2,0,0]).scale.set(1.03,.78,1);
    add('hips',new THREE.BoxGeometry(.045,.032,.012),this.mBuckle,V3(0,.06,.128));
    // 머리
    const H=(g,m,p,sc,r)=>add('head',g,m,p,sc,r);
    H(new THREE.SphereGeometry(.102,24,18),this.mSkinR,V3(0,.04,0),V3(.93,1.06,1));
    H(new THREE.SphereGeometry(.07,16,12),this.mSkinR,V3(0,-.005,.04),V3(1,.8,1));
    [1,-1].forEach(s=>H(new THREE.SphereGeometry(.024,10,8),this.mSkinR,V3(s*.094,.03,0),V3(.5,1,.8)));
    H(new THREE.SphereGeometry(.018,8,6),this.mSkinR,V3(0,.03,.1));
    H(new THREE.SphereGeometry(.106,20,10,Math.PI*1.08,Math.PI*.84,Math.PI*.3,Math.PI*.32),this.mHair,V3(0,.045,0));
    H(new THREE.SphereGeometry(.112,22,10,0,Math.PI*2,0,Math.PI*.5),this.mCap,V3(0,.07,0),V3(.96,.78,1.02));
    H(new THREE.CylinderGeometry(.1,.1,.012,24,1,false,-Math.PI/2,Math.PI),this.mCap,V3(0,.075,.06),V3(.9,1,1.05),[.12,0,0]);
    H(new THREE.SphereGeometry(.014,8,6),this.mCap,V3(0,.158,0));
    // 손 (클럽 방향 기준)
    this.hands=[[ 'hdL',this.mGlove],['hdR',this.mSkinR]].map(([b,m])=>{
      const palm=add(b,new THREE.SphereGeometry(.045,16,12),m,V3(0,-.04,0),V3(.75,1.15,.95));
      add(b,limbGeo(.04,.015,.013,8),m,V3(.02,-.02,.03),null,[-.6,0,0]);return palm});
    // 신발
    ['ftL','ftR'].forEach(b=>{
      add(b,new THREE.SphereGeometry(.06,18,12),this.mShoe,V3(0,-.045,.055),V3(.85,.7,2.1));
      add(b,new THREE.BoxGeometry(.1,.022,.27),this.mSole,V3(0,-.074,.055));
      add(b,new THREE.SphereGeometry(.052,12,8),this.mShoe,V3(0,-.012,-.01));
    });
    // 클럽 · 그림자
    this.club=new THREE.Group();root.add(this.club);
    this.shadow=new THREE.Mesh(new THREE.CircleGeometry(.55,24),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:THEME.golfer.contactShadow,depthWrite:false}));this.shadow.rotation.x=-Math.PI/2;this.shadow.position.y=.02;this.shadow.scale.set(1,.75,1);root.add(this.shadow);
    this.UA=.31;this.FA=.29;this.TH=.45;this.SH=.44;
    this.clubId=null;this.setClub('7I');
  }
  setColors(shirt,cap){const c=shirt==='#ffffff'?'#f3f3f3':shirt;this.mShirt.color.set(c);this.mShirtR.color.set(c);this.mCap.color.set(cap)}
  setClub(id){
    if(id===this.clubId)return;this.clubId=id;this.setClubMeshes(id);this.calib();
  }
  // 클럽: 헤드는 바닥에 놓인 자세로 만든다 (원점=샤프트 끝, 토=-x, 페이스=+z, 바닥=y -.028). 눕는 각도는 calib에서 맞춤
  setClubMeshes(id){
    while(this.club.children.length){const c=this.club.children.pop();c.traverse(o=>o.geometry&&o.geometry.dispose())}
    const L=CLUB_LEN[id],put=id==='PT',wood=id==='1W'||id==='3W',K=THEME.club;
    // 금속: 하늘·잔디가 비치는 작은 환경 그림을 쓴다
    const M=(c,refl,sh)=>new THREE.MeshPhongMaterial({color:TC(c),specular:new THREE.Color(refl,refl,refl),shininess:sh||60,envMap:CLUB_ENV,combine:THREE.MixOperation,reflectivity:refl});
    const add=(p,g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x||0,y||0,z||0);p.add(o);return o};
    const grip=new THREE.LatheGeometry([[0,0],[.0135,0],[.015,-.004],[.0145,-.02],...Array.from({length:18},(_,i)=>[.0142-.0032*i/17-(i%2)*.0007,-.03-i*.0128]),[.0105,-.262],[.006,-.264]].map(a=>new THREE.Vector2(a[0],a[1])).reverse(),12);
    add(this.club,grip,M(K.grip,.04,10));
    const sg=new THREE.CylinderGeometry(.0068,.0046,L-.25,10);sg.translate(0,-(L-.25)/2-.25,0);
    add(this.club,sg,wood?M(K.graphite,.18,80):M(K.shaft,.45,90));
    const head=this.clubHead=new THREE.Group();head.position.y=-L;head.rotation.z=.5;this.club.add(head);
    const fer=add(this.club,new THREE.CylinderGeometry(.0062,.0085,.022,10),M(K.grip,.1,60),0,-L+.052,0);
    const hosel=add(this.club,new THREE.CylinderGeometry(.0085,.0095,.062,12),M(wood?K.wood:put?K.putter:K.iron,wood?.25:.45,90),0,-L+.012,0);
    const steel=()=>M(put?K.putter:K.iron,.45,70);
    if(wood){
      const big=id==='1W'?1:.84,g=new THREE.SphereGeometry(1,32,22),p=g.attributes.position;
      for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const bk=Math.max(0,-z);
        const zz=z>0?Math.min(z*.05,.0125-.004*x*x):-.092*Math.pow(bk,.92);
        const yy=y>0?Math.pow(y,.85)*(.036-.017*bk):-Math.pow(-y,.7)*(.027-.004*bk);
        p.setXYZ(i,(-.046+x*(.062-.012*bk*bk))*big,yy*big-.001+(big<1?-.004:0),zz*big)}
      g.computeVertexNormals();add(head,g,M(K.wood,.22,120));
      const f=new THREE.CircleGeometry(1,28),q=f.attributes.position;for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i);q.setXYZ(i,(-.046+x*.047)*big,(y>0?y*.026:y*.021)*big+(big<1?-.004:0),(.0136-.004*x*x)*big)}
      f.computeVertexNormals();const fm=M(K.woodFace,.25,60);fm.map=CLUB_FACE;add(head,f,fm);
      const mark=new THREE.Shape();mark.moveTo(-.006,0);mark.lineTo(.006,0);mark.lineTo(0,.009);const mk=add(head,new THREE.ShapeGeometry(mark),new THREE.MeshBasicMaterial({color:TC(K.mark)}),-.046*big,.0352*big+(big<1?-.004:0),-.008);mk.rotation.x=-Math.PI/2+.05;
    }else if(put){
      const bar=(w,h,d,r)=>{const s=new THREE.Shape(),a=w/2-r,b=h/2-r;s.absarc(a,b,r,0,Math.PI/2);s.absarc(-a,b,r,Math.PI/2,Math.PI);s.absarc(-a,-b,r,Math.PI,Math.PI*1.5);s.absarc(a,-b,r,Math.PI*1.5,Math.PI*2);const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:.0012,bevelThickness:.0012,bevelSegments:2,curveSegments:5});return g};
      add(head,bar(.108,.027,.012,.006),steel(),-.044,-.0135,.001);
      const fl=add(head,bar(.088,.034,.007,.014),steel(),-.044,-.018,-.017);fl.rotation.x=Math.PI/2;
      add(head,new THREE.BoxGeometry(.003,.0012,.03),new THREE.MeshBasicMaterial({color:TC(K.mark)}),-.044,-.0165,-.018);
      add(head,new THREE.PlaneGeometry(.088,.019),M(K.woodFace,.15,30),-.044,-.0135,.0146);
    }else{
      // 아이언: 토 쪽이 높은 날 + 아래쪽이 두꺼운 뒷면, 번호가 클수록 많이 누움(로프트)
      const loft={'5I':.47,'7I':.59,'9I':.73,PW:.8,SW:.98}[id]||.6,tall=id==='SW'||id==='PW'?1.1:1;
      const blade=(k)=>{const s=new THREE.Shape(),t=.05*tall*k;s.moveTo(.004,-.004);s.lineTo(.002,-.02);s.quadraticCurveTo(-.004,-.027,-.018,-.028);s.quadraticCurveTo(-.05,-.030,-.07,-.024);s.quadraticCurveTo(-.086,-.018,-.085,-.028+t*.72);s.quadraticCurveTo(-.083,-.028+t,-.070,-.028+t);s.lineTo(-.012,-.028+.031*k);s.quadraticCurveTo(-.004,.003,.004,.002);return s};
      const w=new THREE.Group();w.position.y=-.028;w.rotation.x=-loft;w.scale.set(1.12,1.12,1.12);head.add(w);
      const ex=(s,d,b)=>new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:8});
      add(w,ex(blade(1),.0035,.001),steel(),0,.028,0);
      const low=new THREE.Shape();low.moveTo(-.012,-.027);low.quadraticCurveTo(-.05,-.029,-.07,-.023);low.quadraticCurveTo(-.081,-.017,-.079,-.008);low.quadraticCurveTo(-.05,-.013,-.012,-.014);add(w,ex(low,.007,.0015),steel(),0,.028,-.0085);
      const fs=new THREE.Shape();fs.moveTo(-.016,-.0245);fs.lineTo(-.066,-.0235);fs.lineTo(-.066,-.028+.043*tall);fs.lineTo(-.016,-.0005);const fg=new THREE.ShapeGeometry(fs),uv=fg.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,.5+(uv.getX(i)+.041)*4,.5+(uv.getY(i)+.006)*15);
      const fm=M(K.iron,.25,40);fm.map=CLUB_FACE;add(w,fg,fm,0,.028,.0047);
    }
    this.club.traverse(o=>{if(o.isMesh)o.frustumCulled=false});castShadows(this.club);
  }
  calib(){
    const put=this.clubId==='PT',L=CLUB_LEN[this.clubId];this.put=put;
    this.pelY=put?.94:.965;this.tilt0=put?.72:.5;this.side0=put?.02:.12;
    this.stance=put?.15:(this.clubId==='1W'?.24:.21);
    this.G0=put?V3(.03,.9,.34):V3(.06,.86,.42);
    const bx=BALL_X[this.clubId],hb=put?.06:.064,dy=this.G0.y-.03,dx=this.G0.x-bx+hb;
    this.ballD=this.G0.z+Math.sqrt(Math.max(.01,L*L-dy*dy-dx*dx));this.ballX=bx;
    const H0=V3(bx-hb,.03,this.ballD);
    this.d0=H0.clone().sub(this.G0).normalize();
    this.pose(0,true);
    this.C0=this._sh(1).add(this._sh(-1)).multiplyScalar(.5);this.C0.y-=.06;
    this.n=V3(1,0,0).cross(H0.clone().sub(this.C0).normalize()).normalize();
    const Y=this.d0.clone().negate(),X0=V3(1,0,0),Z=X0.addScaledVector(Y,-X0.dot(Y)).normalize(),X=Y.clone().cross(Z);
    this.Q0=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,Y,Z));
  }
  _sh(s){return this._Pc.clone().add(V3(s*.17,.275,0).applyQuaternion(this._Qc))}
  place(ball,aim){
    const D=dirVec(aim),P=perpVec(aim);
    const ox=ball.x-P.x*this.ballD-D.x*this.ballX,oy=ball.y-P.y*this.ballD-D.y*this.ballX;
    this.root.position.set(ox,0,oy);this.root.lookAt(ox+P.x,0,oy+P.y);
  }
  _set(name,Qw,Qparent){this.B[name].quaternion.copy(Qparent).invert().multiply(Qw)}
  pose(th,noClub){
    const put=this.put,back=Math.max(0,th),fwd=Math.max(0,-th),t=performance.now()/1000,B=this.B,R=this.REST;
    const shYaw=put?-th*.18:(-back*.68+ss(0,2.6,fwd)*1.7);
    const hipYaw=put?0:(-back*.28+ss(.1,2.4,fwd)*1.2);
    const shift=put?0:(-.03*ss(0,2.2,back)+.1*ss(0,2.2,fwd));
    const tilt=this.tilt0-(put?0:.42*ss(.9,2.7,fwd)+.05*ss(0,2.3,back));
    const side=this.side0+(put?0:.06*ss(.2,1.6,fwd)-.1*ss(1.6,2.8,fwd));
    const breathe=th===0&&!noClub?Math.sin(t*1.6)*.004:0;
    const pelY=this.pelY+breathe+(put?0:.02*ss(1.4,2.7,fwd));
    const Y1=V3(0,1,0),I=new THREE.Quaternion();
    // 몸통 FK
    const Qh=new THREE.Quaternion().setFromAxisAngle(Y1,hipYaw);
    const Qt=new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt,shYaw,side,'YXZ'));
    const Qs=Qh.clone().slerp(Qt,.45);
    const Ph=V3(shift,pelY,-.03);
    const Ps=Ph.clone().add(V3(0,.06,0).applyQuaternion(Qh));
    const Pc=Ps.clone().add(V3(0,.195,0).applyQuaternion(Qs));
    this._Pc=Pc;this._Qc=Qt;
    B.hips.position.copy(Ph);B.hips.quaternion.copy(Qh);
    this._set('spine',Qs,Qh);this._set('chest',Qt,Qs);
    B.neck.quaternion.identity();
    const lookBall=1-ss(.5,1.6,fwd);
    B.head.quaternion.setFromEuler(new THREE.Euler(.28*lookBall-.05,-shYaw*.75*lookBall+(1-lookBall)*-.2,-side*.5,'YXZ'));
    // 다리 IK
    const lift=put?0:ss(1.3,2.6,fwd);
    [[1,'L'],[-1,'R']].forEach(([s,n])=>{
      const hip=Ph.clone().add(V3(s*.095,-.07,0).applyQuaternion(Qh));
      const tr=s<0,ank=V3(s*this.stance,.085+(tr?lift*.09:0),-.03+(tr?lift*.05:0));
      const {E,H}=ik(hip,ank,this.TH,this.SH,V3(s*.25,0,1));
      const Qth=new THREE.Quaternion().setFromUnitVectors(V3(0,-1,0),E.clone().sub(hip).normalize());
      const Qsh=new THREE.Quaternion().setFromUnitVectors(V3(0,-1,0),H.clone().sub(E).normalize());
      const Qft=new THREE.Quaternion().setFromEuler(new THREE.Euler(tr?-.75*lift:0,s*.18+(tr?lift*.5:0)+(s>0?ss(1,2.6,fwd)*.35:0),0));
      this._set('th'+n,Qth,Qh);this._set('sh'+n,Qsh,Qth);this._set('ft'+n,Qft,Qsh);
    });
    if(noClub){[1,-1].forEach(s=>{const n=s>0?'L':'R';this._set('ua'+n,I,Qt);B['fa'+n].quaternion.identity();B['hd'+n].quaternion.identity()});return}
    // 클럽 궤도
    const hinge=put?0:(back>0?1.5*ss(.25,2.1,back):-1.2*ss(.6,2.6,fwd));
    const C=this.C0.clone();C.x+=shift;
    const qa=new THREE.Quaternion().setFromAxisAngle(this.n,th),qh=new THREE.Quaternion().setFromAxisAngle(this.n,th+hinge);
    const G=this.G0.clone().sub(this.C0).applyQuaternion(qa).add(C);
    const d=this.d0.clone().applyQuaternion(qh);
    this.club.position.copy(G).addScaledVector(d,-.02);this.club.quaternion.copy(qh).multiply(this.Q0);
    // 팔 IK
    const qy=new THREE.Quaternion().setFromAxisAngle(Y1,shYaw),Qhand=qh.clone().multiply(this.Q0);
    [[1,'L',G.clone().addScaledVector(d,.02)],[-1,'R',G.clone().addScaledVector(d,.1)]].forEach(([s,n,T])=>{
      const S=this._sh(s);
      const {E,H}=ik(S,T,this.UA,this.FA,V3(s*.35,-1,-.15).applyQuaternion(qy));
      const Qua=new THREE.Quaternion().setFromUnitVectors(ADIR[s],E.clone().sub(S).normalize());
      const Qfa=new THREE.Quaternion().setFromUnitVectors(ADIR[s],H.clone().sub(E).normalize());
      this._set('ua'+n,Qua,Qt);this._set('fa'+n,Qfa,Qua);this._set('hd'+n,Qhand,Qfa);
    });
  }
}
let golfer=new Golfer();scene.add(golfer.root);
let golferColor='#ffffff';
function setGolferColor(c){golferColor=c;golfer.setColors(c,c===THEME.players[0]?THEME.golfer.capForWhite:c)}
function placeGolfer(pos,aim){golfer.place(pos,aim)}

/* ── Blender로 만든 사실적인 골퍼 (MakeHuman CC0 베이스 + 게임 리그) ── */
function basisQ(d,n){const x=d.clone().normalize(),z=n.clone().addScaledVector(x,-n.dot(x)).normalize(),y=z.clone().cross(x);return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))}
function alignQ(dR,nR,dN,nN){return basisQ(dN,nN).multiply(basisQ(dR,nR).invert())}
const FINGERS=['index','middle','ring','pinky'];
class GolferReal{
  constructor(gltf){
    this.root=new THREE.Group();const sc=gltf.scene;this.root.add(sc);
    this.b={};this.mats={};
    sc.traverse(o=>{if(o.isBone)this.b[o.name]=o;if(o.isMesh){o.frustumCulled=false;const m=o.material;(Array.isArray(m)?m:[m]).forEach(x=>{this.mats[x.name]=x;x.color.convertLinearToSRGB()})}});
    // THEME.golfer 에 색이 있으면 Blender 모델 기본색 대신 그 색 (재질 이름은 blender/build_golfer.py 기준)
    const GM={skin:'Skin',pants:'Pants',belt:'Belt',shoe:'Shoe',sole:'Sole',glove:'Glove',hair:'Hair'};
    for(const k in GM){const c=THEME.golfer[k],m=this.mats[GM[k]];if(c&&m)m.color.set(c)}
    this.root.updateMatrixWorld(true);
    this.rp={};this.rq={};this.rl={};this.par={};
    for(const n in this.b){const B=this.b[n];this.rp[n]=B.getWorldPosition(V3(0,0,0));this.rq[n]=B.getWorldQuaternion(new THREE.Quaternion());this.rl[n]={p:B.position.clone(),q:B.quaternion.clone()};this.par[n]=B.parent&&B.parent.isBone?B.parent.name:null;
      if(!this.par[n])this.rootParentQ=B.parent.getWorldQuaternion(new THREE.Quaternion())}
    const P=this.rp,s=this;
    this.UA=P.lowerarm_l.distanceTo(P.upperarm_l);this.LA=P.hand_l.distanceTo(P.lowerarm_l);
    this.TH=P.calf_l.distanceTo(P.thigh_l);this.SH=P.foot_l.distanceTo(P.calf_l);
    this.ankleY=P.foot_l.y;this.ankleZ=P.foot_l.z;
    // 팔·다리 기준 평면
    this.arm={};[['l',1],['r',-1]].forEach(([k,sg])=>{
      const dU=P['lowerarm_'+k].clone().sub(P['upperarm_'+k]).normalize(),dL=P['hand_'+k].clone().sub(P['lowerarm_'+k]).normalize();
      const hd=P['middle_01_'+k].clone().sub(P['hand_'+k]).normalize();
      let pn=P['index_01_'+k].clone().sub(P['pinky_01_'+k]).cross(hd).normalize();
      if(pn.x*sg>0)pn.negate();        // 손바닥: 기본자세에서 몸 쪽을 향함
      const pc=P['middle_01_'+k].clone().sub(P['hand_'+k]).multiplyScalar(.62).addScaledVector(pn,.024);
      this.arm[k]={dU,dL,n:dU.clone().cross(dL).normalize(),hd,pn,pc}});
    this.leg={};['l','r'].forEach(k=>{const dT=P['calf_'+k].clone().sub(P['thigh_'+k]).normalize(),dC=P['foot_'+k].clone().sub(P['calf_'+k]).normalize();
      let n=dT.clone().cross(dC);if(n.length()<1e-3)n=dT.clone().cross(V3(0,0,1));this.leg[k]={dT,dC,n:n.normalize()}});
    this.club=new THREE.Group();this.root.add(this.club);
    this.shadow=new THREE.Mesh(new THREE.CircleGeometry(.5,24),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:THEME.golfer.contactShadow,depthWrite:false}));this.shadow.rotation.x=-Math.PI/2;this.shadow.position.y=.02;this.shadow.scale.set(1,.75,1);this.root.add(this.shadow);
    this.clubId=null;this.setClub('7I');
  }
  setColors(shirt,cap){if(this.mats.Shirt)this.mats.Shirt.color.set(shirt==='#ffffff'?'#f4f4f4':shirt);if(this.mats.Cap)this.mats.Cap.color.set(cap)}
  setClub(id){if(id===this.clubId)return;this.clubId=id;Golfer.prototype.setClubMeshes.call(this,id);this.calib()}
  calib(){
    const put=this.clubId==='PT',L=CLUB_LEN[this.clubId];this.put=put;
    this.drop=put?.07:.055;this.tilt0=put?.62:.42;this.side0=put?.02:.1;this.ptilt=put?.25:.22;
    this.stance=put?.15:(this.clubId==='1W'?.24:.2);
    this.pose(0,true);
    const C=this._bp('upperarm_l').add(this._bp('upperarm_r')).multiplyScalar(.5);
    this.G0=C.clone().add(put?V3(.03,-.44,.13):V3(.05,-.47,.17));
    const bx=BALL_X[this.clubId],hb=put?.06:.064,dy=this.G0.y-.03,dx=this.G0.x-bx+hb;
    this.ballD=this.G0.z+Math.sqrt(Math.max(.01,L*L-dy*dy-dx*dx));this.ballX=bx;
    const H0=V3(bx-hb,.03,this.ballD);
    this.d0=H0.clone().sub(this.G0).normalize();
    this.ballD+=.044;                                          // 공은 샤프트 끝이 아니라 헤드 가운데 앞에
    this.clubHead.rotation.z=Math.asin(clamp(this.d0.z,-1,1)); // 헤드 바닥이 땅과 나란하게
    this.C0=C.clone();this.C0.y-=.06;
    this.n=V3(1,0,0).cross(H0.clone().sub(this.C0).normalize()).normalize();
    const Y=this.d0.clone().negate(),X0=V3(1,0,0),Z=X0.addScaledVector(Y,-X0.dot(Y)).normalize(),X=Y.clone().cross(Z);
    this.Q0=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,Y,Z));
  }
  place(ball,aim){Golfer.prototype.place.call(this,ball,aim)}
  // 루트 기준 좌표의 뼈 위치
  _bp(n){this.root.updateMatrixWorld(true);const inv=this._inv||(this._inv=new THREE.Matrix4());inv.copy(this.root.matrixWorld).invert();return this.b[n].getWorldPosition(V3(0,0,0)).applyMatrix4(inv)}
  _setW(n,R){const q=R.clone().multiply(this.rq[n]);this.W[n]=q;const pq=this.par[n]?this.W[this.par[n]]||this._restW(this.par[n]):this.rootParentQ;this.b[n].quaternion.copy(pq).invert().multiply(q)}
  _restW(n){return this.rq[n]}
  pose(th,noClub){
    const put=this.put,back=Math.max(0,th),fwd=Math.max(0,-th),t=performance.now()/1000;this.W={};
    const shYaw=put?-th*.18:(-back*.7+ss(0,2.6,fwd)*1.75);
    const hipYaw=put?0:(-back*.3+ss(.1,2.4,fwd)*1.25);
    const shift=put?0:(-.03*ss(0,2.2,back)+.09*ss(0,2.2,fwd));
    const tilt=this.tilt0-(put?0:.36*ss(.9,2.7,fwd)+.04*ss(0,2.3,back));
    const side=this.side0+(put?0:.06*ss(.2,1.6,fwd)-.12*ss(1.6,2.8,fwd));
    const breathe=th===0&&!noClub?Math.sin(t*1.6)*.003:0;
    const drop=this.drop-breathe-(put?0:.03*ss(1.4,2.7,fwd));
    const Y1=V3(0,1,0);
    // 골반·척추
    const Qh=new THREE.Quaternion().setFromEuler(new THREE.Euler(this.ptilt*(1-.7*ss(1,2.7,fwd)),hipYaw,0,'YXZ'));
    const Qt=new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt,shYaw,side,'YXZ'));
    const pv=this.b.pelvis;pv.position.copy(this.rl.pelvis.p).add(V3(shift,-drop,-.035).applyQuaternion((this.par.pelvis?this.rq[this.par.pelvis]:this.rootParentQ).clone().invert()));
    this._setW('pelvis',Qh);
    this._setW('spine_01',Qh.clone().slerp(Qt,.3));this._setW('spine_02',Qh.clone().slerp(Qt,.65));this._setW('spine_03',Qt);
    this._setW('clavicle_l',Qt);this._setW('clavicle_r',Qt);
    const lookBall=1-ss(.5,1.6,fwd);
    const Qhead=Qt.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.32*lookBall-.08,-shYaw*.75*lookBall+(1-lookBall)*-.25,-side*.5,'YXZ')));
    this._setW('neck_01',Qt.clone().slerp(Qhead,.45));this._setW('head',Qhead);
    // 다리
    this.root.updateMatrixWorld(true);
    const lift=put?0:ss(1.3,2.6,fwd);
    [['l',1],['r',-1]].forEach(([k,s])=>{
      const H=this._bp('thigh_'+k),tr=s<0;
      const A=V3(s*this.stance,this.ankleY+(tr?lift*.08:0),this.ankleZ-.02+(tr?lift*.05:0));
      const {E,H:Af}=ik(H,A,this.TH,this.SH,V3(s*.2,0,1));
      const nN=E.clone().sub(H).cross(Af.clone().sub(E)).normalize(),L=this.leg[k];
      const Rt=alignQ(L.dT,L.n,E.clone().sub(H),nN),Rc=alignQ(L.dC,L.n,Af.clone().sub(E),nN);
      this._setW('thigh_'+k,Rt);this._setW('calf_'+k,Rc);
      const Rf=new THREE.Quaternion().setFromEuler(new THREE.Euler(tr?-.7*lift:0,s*.15+(tr?lift*.45:0)+(s>0?ss(1,2.6,fwd)*.3:0),0,'YXZ'));
      this._setW('foot_'+k,Rf);
    });
    if(noClub){['l','r'].forEach(k=>{this._setW('upperarm_'+k,new THREE.Quaternion());this._setW('lowerarm_'+k,new THREE.Quaternion());this._setW('hand_'+k,new THREE.Quaternion())});this.root.updateMatrixWorld(true);return}
    // 클럽
    const hinge=put?0:(back>0?1.5*ss(.25,2.1,back):-1.2*ss(.6,2.6,fwd));
    const C=this.C0.clone();C.x+=shift;
    const qa=new THREE.Quaternion().setFromAxisAngle(this.n,th),qh=new THREE.Quaternion().setFromAxisAngle(this.n,th+hinge);
    const G=this.G0.clone().sub(this.C0).applyQuaternion(qa).add(C);
    const d=this.d0.clone().applyQuaternion(qh);
    const Qc=qh.clone().multiply(this.Q0);
    this.club.position.copy(G).addScaledVector(d,-.02);this.club.quaternion.copy(Qc);
    const Xc=V3(1,0,0).applyQuaternion(Qc),Zc=V3(0,0,1).applyQuaternion(Qc);
    const qy=new THREE.Quaternion().setFromAxisAngle(Y1,shYaw);
    this.root.updateMatrixWorld(true);
    [['l',1,.04],['r',-1,.125]].forEach(([k,s,along])=>{
      const A=this.arm[k],S=this._bp('upperarm_'+k);
      const kd=Xc.clone().multiplyScalar(-.75).addScaledVector(d,.55).normalize();
      const pnN=Zc.clone().multiplyScalar(s>0?-1:1);
      const Rh=alignQ(A.hd,A.pn,kd,pnN);
      const grip=G.clone().addScaledVector(d,along);
      const W=grip.clone().sub(A.pc.clone().applyQuaternion(Rh));
      const {E,H}=ik(S,W,this.UA,this.LA,V3(s*.4,-1,-.2).applyQuaternion(qy));
      const nN=E.clone().sub(S).cross(H.clone().sub(E)).normalize();
      this._setW('upperarm_'+k,alignQ(A.dU,A.n,E.clone().sub(S),nN));
      this._setW('lowerarm_'+k,alignQ(A.dL,A.n,H.clone().sub(E),nN));
      this._setW('hand_'+k,Rh);
      // 손가락 말기 (그립)
      FINGERS.forEach(f=>[1,2,3].forEach(j=>{const n=`${f}_0${j}_${k}`,B=this.b[n];if(!B)return;B.quaternion.copy(this.rl[n].q).multiply(new THREE.Quaternion().setFromAxisAngle(V3(1,0,0),GRIP_CURL*(j===1?.85:1)))}));
      [1,2,3].forEach(j=>{const n=`thumb_0${j}_${k}`,B=this.b[n];if(B)B.quaternion.copy(this.rl[n].q).multiply(new THREE.Quaternion().setFromAxisAngle(V3(THUMB_AX[0],THUMB_AX[1],THUMB_AX[2]).normalize(),GRIP_THUMB))});
    });
  }
}
let GRIP_CURL=1.15,GRIP_THUMB=.5,THUMB_AX=[1,0,0];
(function loadReal(){
  if(!THREE.GLTFLoader)return;
  const done=gltf=>{try{const g=new GolferReal(gltf);scene.remove(golfer.root);golfer=g;castShadows(g.root);g.root.traverse(o=>{if(o.isSkinnedMesh)o.receiveShadow=true});scene.add(g.root);setGolferColor(golferColor);G.realGolfer=true}catch(e){console.error('golfer load',e)}};
  const fail=e=>console.warn('골퍼 모델 로드 실패 — 기본 모델 사용',e);
  const el=document.getElementById('golferGLB');
  if(el){ // 미리보기: 한 파일 안에 모델을 넣어 둔다
    try{const bin=atob(el.textContent.trim()),buf=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)buf[i]=bin.charCodeAt(i);new THREE.GLTFLoader().parse(buf.buffer,'',done,fail)}catch(e){fail(e)}
  }else{ // 앱: assets/golfer.glb
    fetch('assets/golfer.glb').then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer()}).then(b=>new THREE.GLTFLoader().parse(b,'',done,fail)).catch(fail);
  }
})();

