/* ═══ 오늘부터 골퍼 — 3D·코스·효과 디자인 값 (THEME) ═══
   코스 잔디·물·벙커, 하늘·빛, 나무, 먼 산, 깃발, 공·안내선, 바람 나침반, 골퍼 옷, 클럽 색이 여기 다 있어요.
   화면 UI(버튼·패널·글꼴) 색은 src/styles/tokens.css 에 있어요.
   색은 '#rrggbb' 문자열. 값을 바꾸고 `python3 src/build.py` 하면 game/index.html·preview.html에 반영돼요. */
const THEME = {
  // 플레이어 1~4 색: 공 테두리, 이름 점, 셔츠·모자 (1번 흰색일 때 모자는 golfer.capForWhite)
  players: ['#ffffff', '#ffd23f', '#ff6b9a', '#5fd3ff'],

  // 하늘·빛 (tokens.css 의 --sky-* 는 3D가 뜨기 전에 잠깐 보이는 배경)
  sky: {
    top: '#4f8fd0', mid: '#9cc8ea', bottom: '#d3e4ec',   // 하늘 색 (머리 위 → 지평선). bottom은 fog와 비슷하게
    cloudLight: '#ffffff', cloudShade: '#a9b9cb', cloudCover: 0.66, cloudSpeed: 0.00025,  // 구름 밝은 쪽·그늘 색, 양(0~1), 흐르는 빠르기
    fog: '#d3e4ec', fogNear: 160, fogFar: 1500,   // 멀리 갈수록 이 색으로 흐려짐
    hemiSky: '#f0f8ff', hemiGround: '#74845c', hemiPower: 0.7,  // 전체 은은한 빛 (위/아래)
    sun: '#fff0d2', sunPower: 0.68,              // 햇빛
    sunDir: [-62, 80, 34],                       // 해가 있는 방향 (x 오른쪽, y 위, z 골퍼 뒤쪽). y가 작을수록 그림자가 길어짐
    shadowRange: 6,                              // 실시간 그림자 범위 (공 둘레 m, 넓힐수록 흐려짐)
    outerGround: '#35552a',                      // 코스 바깥 끝없는 바닥
  },

  // 코스 바닥 (3D 바닥 텍스처와 위에서 보는 지도에 같이 쓰임)
  course: {
    ob: '#35552a',                  // OB 숲 바닥
    obLine: 'rgba(255,255,255,.35)', // 러프 바깥 흰 경계선(OB 선)
    rough: '#4f7a35',
    fairwayEdge: '#628f3f', fairway: '#78a548',
    stripe: 'rgba(255,255,255,.08)', stripeWidth: 9,   // 페어웨이 잔디 깎은 줄무늬 (폭 m)
    tee: '#82b052',
    fringe: '#7dab4e', greenLight: '#9cc868', greenDark: '#8abb5a',
    water: '#2f7fc8', waterEdge: '#a6d8ff', waterBank: '#5e8f4a', waterShine: 'rgba(255,255,255,.08)',
    sand: '#d9c795', sandEdge: '#c9b57a', sandLip: '#3f7533',
    treeShadow: 'rgba(0,0,0,.28)',
    detail: 0.85,                   // 잔디 결 진하기 (0 = 없음)
    bunkerDepth: 1.0,               // 벙커가 파여 보이는 정도 (음영만, 0 = 평평)
    mapTree: ['#1c4426', '#1f4a2a'],                       // 지도에서 나무 점
    markers: { 200: '#3b6fd8', 150: '#ffffff', 100: '#e94f37' }, // 거리 말뚝 (그린까지 m)
    teeMarker: '#e94f37',
    slopeArrow: '#ffffff', slopeArrowOpacity: 0.8,         // 그린 경사 화살표
  },

  // 나무 (HSL: 색상 0~1, 채도, 밝기)
  trees: {
    pine:  { hue: 0.29, hueVar: 0.03, sat: 0.36, light: 0.24 },   // 소나무 잎
    broad: { hue: 0.235, hueVar: 0.05, sat: 0.44, light: 0.21 },   // 활엽수 잎 (덩어리마다 hueVar 안에서 달라짐)
    trunk: '#4d3624', branch: '#523b26',
    tint: [0.82, 1.12],         // 나무마다 밝기 차이 (최소, 최대)
    pineShare: 0.45,            // 코스 가까운 나무 중 소나무 비율
    farPineShare: 0.7,          // 멀리 있는 나무 중 소나무 비율
    farCount: 700,              // 멀리 있는 숲 나무 수 (한 그루에 삼각형 2개)
    farBehind: 0.3,             // 그중 그린 뒤에 심는 비율
  },

  // 지평선 산 (height: 높이 배율). 바꾼 뒤 node tools/make-sky.mjs 로 그림을 다시 만들어야 반영됨
  mountains: { height: 1, forest: '#3f6040', forestLight: '#6d8a52', rock: '#a09a90', far: '#8fabc4' },  // far: 먼 산에 끼는 푸른 안개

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
  golfer: { skin: null, pants: null, belt: null, shoe: null, sole: null, glove: null, hair: null, capForWhite: '#2f8a4a',
    contactShadow: 0.1 },  // 발밑 은은한 그늘

  // 클럽
  club: {  // graphite: 우드 샤프트, mark: 헤드 위 조준 표시
    grip: '#1b1d20', shaft: '#c9ced3', wood: '#1d2433', woodFace: '#b9bec4', iron: '#c7ccd1', putter: '#b7bcc2', graphite: '#23272e', mark: '#ffffff' },
};
const TC = (hex) => new THREE.Color(hex);   // THEME 색 → THREE.Color
