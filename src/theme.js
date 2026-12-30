/* ═══ 오늘부터 골퍼 — 3D·코스·효과 디자인 값 (THEME) ═══
   코스 잔디·물·벙커, 하늘·빛, 나무, 먼 산, 깃발, 공·안내선, 바람 나침반, 골퍼 옷, 클럽 색이 여기 다 있어요.
   화면 UI(버튼·패널·글꼴) 색은 src/styles/tokens.css 에 있어요.
   색은 '#rrggbb' 문자열. 값을 바꾸고 `python3 src/build.py` 하면 game/index.html·preview.html에 반영돼요. */
const THEME = {
  // 플레이어 1~4 색: 공 테두리, 이름 점, 셔츠·모자 (1번 흰색일 때 모자는 golfer.capForWhite)
  players: ['#ffffff', '#ffd23f', '#ff6b9a', '#5fd3ff'],

  // 하늘·빛 (하늘 그라디언트 자체는 tokens.css 의 --sky-*)
  sky: {
    fog: '#cfe3ee', fogNear: 160, fogFar: 820,   // 멀리 갈수록 이 색으로 흐려짐
    hemiSky: '#f0f8ff', hemiGround: '#46602f', hemiPower: 0.9,  // 전체 은은한 빛 (위/아래)
    sun: '#fff6e0', sunPower: 0.7,               // 햇빛
    outerGround: '#24502f',                      // 코스 바깥 끝없는 바닥
  },

  // 코스 바닥 (3D 바닥 텍스처와 위에서 보는 지도에 같이 쓰임)
  course: {
    ob: '#24502f',                  // OB 숲 바닥
    obLine: 'rgba(255,255,255,.35)', // 러프 바깥 흰 경계선(OB 선)
    rough: '#4d8a3c',
    fairwayEdge: '#5f9f44', fairway: '#6db24e',
    stripe: 'rgba(255,255,255,.08)', stripeWidth: 9,   // 페어웨이 잔디 깎은 줄무늬 (폭 m)
    tee: '#82c562',
    fringe: '#7cc15a', greenLight: '#a8e27f', greenDark: '#88cd63',
    water: '#2f7fc8', waterEdge: '#a6d8ff', waterBank: '#5e8f4a', waterShine: 'rgba(255,255,255,.08)',
    sand: '#ead9a2', sandEdge: '#c9b57a', sandLip: '#3f7533',
    treeShadow: 'rgba(0,0,0,.28)',
    grain: ['rgba(0,0,0,.07)', 'rgba(255,255,255,.045)'],  // 잔디 자글자글한 점
    mapTree: ['#1c4426', '#1f4a2a'],                       // 지도에서 나무 점
    markers: { 200: '#3b6fd8', 150: '#ffffff', 100: '#e94f37' }, // 거리 말뚝 (그린까지 m)
    teeMarker: '#e94f37',
    slopeArrow: '#ffffff', slopeArrowOpacity: 0.8,         // 그린 경사 화살표
  },

  // 나무 (HSL: 색상 0~1, 채도, 밝기)
  trees: {
    pine:  { hue: 0.31, hueVar: 0.03, sat: 0.45, light: 0.10 },   // 소나무 잎
    broad: { hue: 0.24, hueVar: 0.06, sat: 0.50, light: 0.13 },   // 활엽수 잎 (덩어리마다 hueVar 안에서 달라짐)
    trunk: '#4d3624', branch: '#523b26',
    tint: [0.82, 1.12],         // 나무마다 밝기 차이 (최소, 최대)
    pineShare: 0.45,            // 코스 가까운 나무 중 소나무 비율
    farPineShare: 0.7,          // 멀리 있는 나무 중 소나무 비율
    farCount: 300,              // 멀리 있는 숲 나무 수 (많을수록 무거움)
  },

  // 지평선 산 (아래색, 위색)
  mountains: { near: ['#8eaa9c', '#a9c1b2'], far: ['#9fb7c4', '#b9cad3'] },

  // 깃발·깃대·홀컵
  flag: {
    cloth: ['#c9302a', '#e8473a'],   // 깃발 천 (깃대 쪽 → 끝)
    numberCircle: '#ffffff', number: '#c9302a',
    poleStripes: ['#f5f5f0', '#facc29'], stripeLen: 0.2,  // 깃대 줄무늬 (m)
    knob: '#f2c33a',
    cupLiner: '#f3f3f0', cup: '#090d0a',
  },

  // 공·안내선·지도 표시
  ball: '#ffffff',
  guide: { color: '#ffffff', dotsOpacity: 0.92, ringOpacity: 0.95, fillOpacity: 0.18 },
  mapPin: '#e94f37',

  // 바람 나침반·바람 줄기
  wind: { dial: '#0a1f14', calm: '#7fe0a0', mid: '#ffd23f', strong: '#ff6a4d', streak: '255,255,255' },

  // 파티클 색
  fx: { crit: '#ffd23f', hole: ['#ffffff', '#ffd23f'], water: '#7fd0ff', sand: '#e8d8a0', ob: '#ffffff' },

  // 타점 고르는 공 그림의 빨간 점
  impactDot: '#e94f37',

  // 골퍼 (Blender 모델). null 이면 모델 기본색. 셔츠·모자는 플레이어 색을 따름
  golfer: { skin: null, pants: null, belt: null, shoe: null, sole: null, glove: null, hair: null, capForWhite: '#2f8a4a' },

  // 클럽
  club: { grip: '#1b1d20', shaft: '#c9ced3', wood: '#1d2433', woodFace: '#b9bec4', iron: '#c7ccd1', putter: '#b7bcc2' },
};
const TC = (hex) => new THREE.Color(hex);   // THEME 색 → THREE.Color
