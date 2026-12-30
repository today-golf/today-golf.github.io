/* ── 코스 바닥 재질 ──
   큰 색(러프·페어웨이·물)은 drawTop이 그린 그림, 가까이 보이는 결은 잔디·모래 질감(assets/tex, tools/make-textures.mjs로 생성).
   그린·벙커는 셰이더에서 바로 계산해서 가까이 가도 경계가 깨지지 않는다. 벙커 깊이는 음영으로만 표현(바닥은 평평, 공 물리와 무관) */
// assets/tex 그림 불러오기 (미리보기: 한 파일 안에 넣어 둔 그림)
function loadTex(k,ok,ext){const el=document.getElementById('tex-'+k);new THREE.TextureLoader().load(el?el.textContent.trim():'assets/tex/'+k+'.'+(ext||'webp'),ok,undefined,()=>console.warn('그림 로드 실패',k))}
const GROUND_TEX={};
['turf','rough','sand'].forEach(k=>{
  const u={value:new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1,THREE.RGBAFormat)};u.value.needsUpdate=true;GROUND_TEX[k]=u; // 불러오기 전: 결 없는 회색
  loadTex(k,t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());u.value=t},'jpg');
});
const MAX_BUNKERS=8;
function groundMaterial(map,mask){
  const C=G.course,T=THEME.course,v4=()=>new THREE.Vector4(0,0,1,1);
  const B=C.bunkers.slice(0,MAX_BUNKERS),bk=Array.from({length:MAX_BUNKERS},v4),br=Array.from({length:MAX_BUNKERS},()=>new THREE.Vector2(1,0));
  B.forEach((b,i)=>{bk[i].set(b.x,b.y,b.rx,b.ry);br[i].set(Math.cos(b.rot),Math.sin(b.rot))});
  const U={tTurf:GROUND_TEX.turf,tRough:GROUND_TEX.rough,tSand:GROUND_TEX.sand,tMask:{value:mask},
    uGreen:{value:new THREE.Vector3(C.green.x,C.green.y,C.green.r)},uBk:{value:bk},uBr:{value:br},uBn:{value:B.length},
    uSunG:{value:new THREE.Vector2(SUN_DIR.x,SUN_DIR.z).normalize()},
    cFringe:{value:TC(T.fringe)},cGreen:{value:TC(T.greenLight)},cGreen2:{value:TC(T.greenDark)},cSand:{value:TC(T.sand)},cLip:{value:TC(T.sandLip)},
    uDetail:{value:T.detail},uDepth:{value:T.bunkerDepth}};
  const m=new THREE.MeshPhongMaterial({map,specular:0,shininess:1});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vWP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vWP;
uniform sampler2D tTurf,tRough,tSand,tMask;uniform vec3 uGreen,cFringe,cGreen,cGreen2,cSand,cLip;
uniform vec4 uBk[${MAX_BUNKERS}];uniform vec2 uBr[${MAX_BUNKERS}];uniform int uBn;uniform vec2 uSunG;uniform float uDetail,uDepth;
// 가장 가까운 벙커까지 거리(안쪽이 음수, m)와 바깥 방향
float bunkerSD(vec2 P,out vec2 dir){float best=1e4;dir=vec2(1.,0.);
  for(int i=0;i<${MAX_BUNKERS};i++){if(i>=uBn)break;vec2 d=P-uBk[i].xy,c=uBr[i],r=uBk[i].zw;
    vec2 q=vec2(d.x*c.x+d.y*c.y,-d.x*c.y+d.y*c.x),g=q/(r*r);float k0=length(q/r),k1=max(length(g),1e-4),sd=k0*(k0-1.)/k1;
    if(sd<best){best=sd;g/=k1;dir=vec2(g.x*c.x-g.y*c.y,g.x*c.y+g.y*c.x);}}
  return best;}
vec2 rot2(vec2 p){return vec2(p.x*.83-p.y*.56,p.x*.56+p.y*.83);}`)
    .replace('#include <map_fragment>',`#include <map_fragment>
  vec2 P=vWP;float aa=max(.03,length(fwidth(P))*.6);
  // 결: 가까운 무늬 + 돌려서 크게 깐 무늬(반복이 덜 보이게)
  vec3 nTurf=texture2D(tTurf,P*.62).rgb*.62+texture2D(tTurf,rot2(P)*.13).rgb*.38;
  vec3 nRough=texture2D(tRough,P*.4).rgb*.65+texture2D(tRough,rot2(P)*.085).rgb*.35;
  float big=texture2D(tRough,rot2(P)*.012).g*.6+texture2D(tTurf,P*.021).g*.4;
  float wob=texture2D(tRough,P*.045).g-.5;
  float shortG=texture2D(tMask,vUv).r;
  vec3 ground=diffuseColor.rgb;
  float gd=distance(P,uGreen.xy)-uGreen.z;
  float inF=1.-smoothstep(-aa,aa,gd-3.+wob*.5),inG=1.-smoothstep(-aa,aa,gd+wob*.12);
  ground=mix(ground,cFringe,inF);
  float mow=smoothstep(-.06,.06,sin(P.x*2.6))*2.-1.;
  vec3 gc=mix(cGreen,cGreen2,smoothstep(0.,uGreen.z,distance(P,uGreen.xy)))*(1.+mow*.022*(1.-smoothstep(.15,.5,aa)));
  ground=mix(ground,gc,inG);shortG=max(shortG,inF);
  vec3 det=mix(nRough,nTurf,shortG)*2.;
  float amt=uDetail*mix(mix(1.,.8,shortG),.42,inG);
  ground*=mix(vec3(1.),det,amt)*(1.+(big-.5)*.9*mix(1.,.45,inG));
  // 벙커
  vec2 bDir,tmpD;float bs=bunkerSD(P,bDir)+wob*.55;
  float inB=1.-smoothstep(-aa,aa,bs);
  float lip=(1.-smoothstep(.05,.55,bs))*(1.-inB);
  ground=mix(ground,cLip*mix(vec3(1.),nRough*2.,uDetail),lip*.75);
  vec3 sandC=cSand*mix(vec3(1.),texture2D(tSand,P*.24).rgb*1.5+texture2D(tTurf,rot2(P)*.09).ggg*.5,1.25)*(1.+(big-.5)*.6);
  // 해 쪽 턱이 모래에 드리우는 그늘 + 턱 바로 아래 어두운 띠
  float sh=smoothstep(-.12,.12,bunkerSD(P+uSunG*uDepth*.9,tmpD)+wob*.55);
  sandC*=1.-.38*sh;sandC*=1.-.35*smoothstep(-.28,0.,bs);
  ground=mix(ground,sandC,inB);
  diffuseColor.rgb=ground;`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {float t=clamp(-bs/2.2,0.,1.),sl=uDepth*.75*(1.-t)*(1.-t)*inB-uDepth*.3*lip;   // 안쪽은 가운데로 내려가는 비탈, 턱은 살짝 솟음
   vec3 wn=normalize(vec3(-bDir.x*sl,1.,-bDir.y*sl));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`);
  };
  return m;
}
