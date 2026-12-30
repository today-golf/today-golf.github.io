/* ── 하늘·구름·먼 산 ──
   구름과 산은 미리 그려 둔 360도 파노라마 그림(assets/tex/clouds·hills.webp, tools/make-sky.mjs로 생성)을 둥근 하늘에 비춘다.
   구름은 아주 천천히 흐른다. 하늘·구름 색은 THEME.sky에서 바로 바뀌고, 산(THEME.mountains)·구름 양은 그림을 다시 만들어야 바뀐다 */
const skyMat=(()=>{
  const S=THEME.sky,CLOUD_TOP=1.35,HILL_LO=-.03,HILL_HI=.27,u=v=>({value:v}),sunU=u(SUN_DIR); // 높이 값은 tools/make-sky.mjs 와 같아야 함
  const skyTex=k=>{const e=u(new THREE.DataTexture(new Uint8Array(4),1,1,THREE.RGBAFormat));e.value.needsUpdate=true; // 불러오기 전: 투명
    loadTex(k,t=>{t.wrapS=THREE.RepeatWrapping;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;t.premultiplyAlpha=true;t.format=THREE.RGBAFormat;e.value=t});return e};
  const m=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,side:THREE.BackSide,uniforms:{tC:skyTex('clouds'),tH:skyTex('hills'),uT:u(0),uSun:sunU,cTop:u(TC(S.top)),cMid:u(TC(S.mid)),cBot:u(TC(S.bottom)),cLit:u(TC(S.cloudLight)),cSh:u(TC(S.cloudShade)),cSun:u(TC(S.sun))},
    vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}',
    fragmentShader:`varying vec3 vD;uniform sampler2D tC,tH;uniform float uT;uniform vec3 uSun,cTop,cMid,cBot,cLit,cSh,cSun;
void main(){vec3 d=normalize(vD);float e=asin(clamp(d.y,-1.,1.)),u=atan(d.z,d.x)/6.2831853;
  vec3 c=mix(cBot,cMid,smoothstep(0.,.2,e));c=mix(c,cTop,smoothstep(.12,.85,e));
  float s=max(0.,dot(d,uSun));c+=cSun*(pow(s,6.)*.1+pow(s,60.)*.25+smoothstep(.9994,.9998,s));
  vec4 k=texture2D(tC,vec2(u+uT,clamp(e/${CLOUD_TOP},.002,.998)));float up=step(0.,e);
  c=mix(c,mix(mix(cSh,cLit,k.r/max(k.a,.01)),cBot,.55*(1.-smoothstep(.0,.3,e))),k.a*up*.95);
  float y=(e-(${HILL_LO}))/${(HILL_HI-HILL_LO).toFixed(3)};if(y<1.){vec4 h=texture2D(tH,vec2(u,clamp(y,.002,.998)));c=c*(1.-h.a)+h.rgb;}
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.;   // 그라디언트 띠 방지
  gl_FragColor=vec4(c,1.);}`});
  const dome=new THREE.Mesh(new THREE.SphereGeometry(100,32,20),m);dome.frustumCulled=false;dome.renderOrder=-3;scene.add(dome);
  return m})();
