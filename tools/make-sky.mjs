// 하늘 그림 만들기: node tools/make-sky.mjs → game/assets/tex/{clouds,hills}.webp
//  - 구름(밝기·짙기만, 색은 THEME.sky가 정함)과 먼 산을 360도 파노라마로 미리 그려 둔다 (게임을 켤 때 그리면 오래 멈춰서)
//  - THEME.mountains, THEME.sky의 cloudCover·sunDir·bottom을 바꾸면 이걸 다시 실행하고 python3 src/build.py
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'game/assets/tex');
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage();
page.on('console', (m) => console.log(m.text()));
await page.addScriptTag({ path: path.join(ROOT, 'game/js/three.min.js') });
await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'src/theme.js'), 'utf8') });
const res = await page.evaluate(() => {
  const S=THEME.sky,M=THEME.mountains,CLOUD_TOP=1.35,HILL_LO=-.03,HILL_HI=.27; // 그림이 담는 높이(라디안). src/js/54-sky.js 와 같아야 함
  const u=v=>({value:v}),sunU=u(new THREE.Vector3(...S.sunDir).normalize());
  const NOISE=`float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p);p=p*2.03+vec3(7.1,3.7,5.3);a*=.5;}return s;}
float rg(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){float n=1.-abs(vn(p)*2.-1.);s+=a*n*n;p=p*2.07+vec3(3.3,8.1,1.7);a*=.48;}return s;}`;
  const paint=(w,h,q,uniforms,frag)=>{const r=new THREE.WebGLRenderer({alpha:true,preserveDrawingBuffer:true});r.setSize(w,h,false);
    const m=new THREE.ShaderMaterial({uniforms,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 vUv;uniform vec3 uSun;\n'+NOISE+frag,depthTest:false,depthWrite:false,blending:THREE.NoBlending}),o=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m),sc=new THREE.Scene();o.frustumCulled=false;sc.add(o);
    r.render(sc,new THREE.Camera());return r.domElement.toDataURL('image/webp',q)};
  return{
    clouds:paint(2048,512,.8,{uSun:sunU,uCover:u(S.cloudCover)},`uniform float uCover;
float den(vec3 d){vec2 c=d.xz/(d.y+.16);vec3 p=vec3(c.x*1.25,4.,c.y*1.25);p.xz+=(vec2(vn(p*1.7),vn(p*1.7+9.))-.5)*.5;float base=vn(p*.55+2.);return fb(p*1.15)+(base-.5)*.38;}
void main(){float a=vUv.x*6.2831853,e=vUv.y*${CLOUD_TOP};vec3 d=vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e));
  float t=.74-uCover*.42,n=den(d),al=smoothstep(t,t+.17,n);
  vec3 up=normalize(d+vec3(0.,.055,0.)),sd=normalize(d+uSun*.07);
  float lit=clamp(.62+(n-den(sd))*1.9+(n-den(up))*2.2,0.,1.);lit=mix(lit,.5,smoothstep(t+.12,t+.4,n)*.35);
  float wisp=smoothstep(.5,.8,fb(vec3(d.x*2.+d.z,d.y*9.,d.z*2.)*1.6))*.22*smoothstep(.12,.5,e);
  al=max(al*smoothstep(.0,.09,e),wisp);gl_FragColor=vec4(vec3(mix(lit,.95,step(al,wisp)))*al,al);}`),
    // 산: 먼 능선부터 앞 능선까지 3겹. 골짜기마다 햇빛·그늘이 지고, 멀수록·아래일수록 안개색
    hills:paint(4096,512,.82,{uSun:sunU,uH:u(M.height),cHaze:u(TC(S.bottom)),cForest:u(TC(M.forest)),cForest2:u(TC(M.forestLight)),cRock:u(TC(M.rock)),cFar:u(TC(M.far))},`uniform float uH;uniform vec3 cHaze,cForest,cForest2,cRock,cFar;
void main(){float a=vUv.x*6.2831853,e=mix(${HILL_LO},${HILL_HI},vUv.y);vec3 c=vec3(cos(a),0.,sin(a));vec3 col=cHaze;float al=0.;
  for(int k=0;k<3;k++){float L=float(k),o=L*13.7;
    float r=rg(c*(1.7+L*.5)+o)*.62+fb(c*(5.+L*3.)+o)*.3+vn(c*(34.+L*50.)+o)*.02;
    float H=(k==0?.215:k==1?.15:.078)*(r*1.5-.12)*uH;
    float in_=smoothstep(-.0009,.0009,H-e);if(in_<=0.)continue;
    // 비탈 무늬: 능선에서 아래로 흘러내리는 골
    vec3 p=vec3(c.x,(e-H*.6)*1.15,c.z)*(12.+L*8.)+o;p+=(vec3(fb(p*.55),fb(p*.55+5.),fb(p*.55+9.))-.5)*1.5;float d=.045;
    float n=rg(p);vec3 tx=vec3(-sin(a),0.,cos(a));float gx=(rg(p+tx*d*4.)-n)/d*.2,gy=(rg(p+vec3(0.,d*4.,0.))-n)/d*.2;
    vec3 nm=normalize(-c*.75-tx*gx*1.3+vec3(0.,.7-gy*1.1,0.));float li=.42+.72*max(0.,dot(nm,uSun));
    float tr=vn(vec3(c.x,e*1.6,c.z)*(330.+L*120.)+o),rel=e/max(H,.001);
    vec3 s=mix(cForest,cForest2,smoothstep(.3,.75,fb(p*.7+4.)))*(.8+.4*tr);
    s=mix(s,cRock,smoothstep(.62,.95,rel+n*.35-.12)*(k==0?.75:k==1?.35:0.));s*=li;
    float hz=(k==0?.72:k==1?.52:.3);hz=clamp(hz+(1.-smoothstep(0.,.6,rel))*.22,0.,.96);
    s=mix(s,mix(cFar,cHaze,1.-smoothstep(0.,.8,rel)),hz);col=mix(col,s,in_);al=max(al,in_);}
  gl_FragColor=vec4(col*al,al);}`)};
});
for (const k in res) { const b = Buffer.from(res[k].split(',')[1], 'base64'); fs.writeFileSync(path.join(OUT, k + '.webp'), b); console.log(k + '.webp', Math.round(b.length / 1024) + 'KB'); }
await browser.close();
