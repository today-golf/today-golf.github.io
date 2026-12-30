/* 앱(Capacitor): js/cap.js가 GolfNative(진동·브라우저·뒤로가기)를, js/config.js가 GOLF_CONFIG를 넣는다. 미리보기에는 둘 다 없다 */
const NATIVE=window.GolfNative&&window.GolfNative.isNative?window.GolfNative:null;
const CONF=window.GOLF_CONFIG||{SITE:'https://today-golf.ohsangplay.com/',APP:false};
function haptic(kind){try{if(NATIVE){const H=NATIVE.Haptics;if(kind==='crit')H.impact({style:NATIVE.ImpactStyle.Heavy});else if(kind==='hole')H.notification({type:NATIVE.NotificationType.Success});else if(kind==='bad')H.notification({type:NATIVE.NotificationType.Warning});else H.impact({style:NATIVE.ImpactStyle.Light})}else if(navigator.vibrate)navigator.vibrate(kind==='crit'?40:kind==='hole'?[30,60,30]:15)}catch(e){}}
function openPage(page){const url=CONF.SITE+page;if(NATIVE)NATIVE.Browser.open({url});else window.open(url,'_blank','noopener')}
/* ================== 데이터 ================== */
const CLUBS=[
 {id:'1W',name:'드라이버',loft:10.5,max:230,roll:.14,disp:3.0,wind:.80,apex:30,use:'티샷. 가장 멀리'},
 {id:'3W',name:'3번 우드',loft:15,max:205,roll:.11,disp:2.6,wind:.85,apex:28,use:'긴 세컨드 샷'},
 {id:'5I',name:'5번 아이언',loft:24,max:170,roll:.08,disp:2.2,wind:.95,apex:28,use:'롱 아이언'},
 {id:'7I',name:'7번 아이언',loft:31,max:150,roll:.06,disp:1.8,wind:1.0,apex:31,use:'기본 미들 아이언'},
 {id:'9I',name:'9번 아이언',loft:40,max:128,roll:.045,disp:1.5,wind:1.1,apex:33,use:'숏 아이언, 그린 공략'},
 {id:'PW',name:'피칭 웨지',loft:46,max:108,roll:.03,disp:1.3,wind:1.15,apex:33,use:'100m 안팎 어프로치'},
 {id:'SW',name:'샌드 웨지',loft:56,max:75,roll:.02,disp:1.2,wind:1.25,apex:30,use:'벙커 탈출, 짧은 어프로치'},
 {id:'PT',name:'퍼터',loft:3,max:30,roll:0,disp:.6,wind:0,apex:0,putter:true,use:'그린 위에서 굴리기'},
];
const FRIC={green:.9,fringe:2.2,fairway:2.6,tee:2.6,rough:7,bunker:40,water:40,ob:40};
const LIE={tee:'티잉 구역',fairway:'페어웨이',rough:'러프',bunker:'벙커',green:'그린',fringe:'프린지',water:'페널티 구역',ob:'OB'};
const PCOL=THEME.players;

/* ================== 유틸 ================== */
const $=s=>document.querySelector(s);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const dirVec=a=>({x:Math.sin(a),y:-Math.cos(a)});
const perpVec=a=>({x:Math.cos(a),y:Math.sin(a)});
const angleTo=(a,b)=>Math.atan2(b.x-a.x,-(b.y-a.y));
const normAng=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let rnd=Math.random;
const R=(a,b)=>a+rnd()*(b-a);
function gauss(){let u=0,v=0;while(!u)u=Math.random();while(!v)v=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}
function segDist(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;let t=l?((p.x-a.x)*dx+(p.y-a.y)*dy)/l:0;t=clamp(t,0,1);return Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t)}
function lineDist(p,L){let m=1e9;for(let i=1;i<L.length;i++){const d=segDist(p,L[i-1],L[i]);if(d<m)m=d}return m}
function inEll(p,e){const dx=p.x-e.x,dy=p.y-e.y,c=Math.cos(e.rot),s=Math.sin(e.rot);const lx=dx*c+dy*s,ly=-dx*s+dy*c;return (lx*lx)/(e.rx*e.rx)+(ly*ly)/(e.ry*e.ry)<=1}

