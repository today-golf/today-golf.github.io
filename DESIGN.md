# 디자인 바꾸는 법 (오늘부터 골퍼)

게임 화면은 `src/`에서 만들고, `python3 src/build.py`가 `game/index.html`(앱)과 `preview.html`(미리보기)로 합쳐요.
**`game/index.html`, `preview.html`은 직접 고치지 말고 `src/`를 고친 뒤 빌드**해요.

## 어디를 바꾸면 되나

| 바꾸고 싶은 것 | 파일 | 위치 |
|---|---|---|
| 버튼·패널·팝업 색, 글꼴, HUD·하늘 그라디언트, 힘 게이지 색, CRITICAL 글자 색 | `src/styles/tokens.css` | `:root` 변수 |
| 버튼 모양·크기·여백 등 화면 요소 모양 | `src/styles/hud.css` · `stage.css` · `panel.css` · `screens.css` | 파일 맨 위 설명 참고 |
| 화면 구성(버튼 순서, 문구, 팝업 내용) | `src/index.html` | `<!-- 처음 화면 -->` 등 주석 |
| 코스 잔디·러프·그린·물·벙커·OB 색, 페어웨이 줄무늬 | `src/theme.js` | `THEME.course` |
| 잔디 결 진하기, 벙커 파인 정도 | `src/theme.js` | `THEME.course.detail`, `bunkerDepth` |
| 해 방향(그림자 길이)·그림자 범위 | `src/theme.js` | `THEME.sky.sunDir`, `shadowRange` |
| 잔디·러프·모래 질감 그림 | `tools/make-textures.mjs` → `game/assets/tex/*.jpg` | 회색 평균의 결만 담당, 색은 `THEME.course` |
| 하늘·구름 색, 안개·빛, 구름 흐르는 빠르기 | `src/theme.js` | `THEME.sky` |
| 나무 색·비율·숲 나무 수, 그린 뒤 나무 비율 | `src/theme.js` | `THEME.trees` |
| 나무 모양(가지 층, 잎 뭉치) | `src/js/55-nature.js` | `makePine`, `makeBroad` (먼 숲 그림 `farMat`은 이 모양을 찍어서 자동으로 만들어짐) |
| 잎·솔가지·나무껍질 그림 | `src/js/55-nature.js` | `TREE_TEX` |
| 먼 산 색·높이, 구름 양 | `src/theme.js` | `THEME.mountains`, `THEME.sky.cloudCover` → 바꾼 뒤 `node tools/make-sky.mjs`로 그림을 다시 만들고 빌드 |
| 깃발·깃대·홀컵 색 | `src/theme.js` | `THEME.flag` |
| 깃발 모양·펄럭임 | `src/js/56-course3d.js`(모양), `src/js/80-loop.js`(펄럭임, `flagCloth`) | |
| 깃발 천 그림(홀 번호) | `src/js/55-nature.js` | `flagTexture` |
| 공·안내선·낙하지점 원 | `src/theme.js` | `THEME.ball`, `THEME.guide` |
| 바람 나침반·바람 줄기 | `src/theme.js`(색), `src/js/40-ui.js`(`drawWind`) | |
| 파티클 색(크리티컬·홀인·물·벙커) | `src/theme.js` | `THEME.fx` |
| 플레이어 1~4 색 (공 테두리·셔츠·모자) | `src/theme.js` | `THEME.players` |
| 골퍼 옷·피부·머리 색 | `src/theme.js` | `THEME.golfer` (null이면 모델 기본색) |
| 골퍼 몸·옷 모양 | `blender/build_golfer.py` → `game/assets/golfer.glb` | README의 "골퍼 캐릭터 다시 만들기" |
| 클럽 색(헤드·샤프트·조준 표시) | `src/theme.js` | `THEME.club` |
| 클럽 모양, 금속에 비치는 풍경 | `src/js/60-golfer.js` | `setClubMeshes`, `CLUB_ENV` |
| 공 딤플 | `src/js/70-play.js` | `DIMPLE` |
| 카메라 위치(골퍼 뒤 시점, 퍼팅 시점) | `src/js/80-loop.js` | `aimView` |
| 앱 아이콘·스플래시 | `app/assets/*.png` → `cd app && npx @capacitor/assets generate` | |
| 안내 페이지(today-golf.ohsangplay.com) | `web/index.html` | 파일 안 `<style>` |

## 게임 코드 파일 (`src/js/`, 이름 순서대로 이어 붙음)

| 파일 | 내용 |
|---|---|
| `00-core.js` | 앱 연결(진동·브라우저), 클럽 데이터, 공통 함수 |
| `10-course.js` | 코스 만들기, 스테이지 정의(`STAGE_THEMES`, `stageDef`), 저장 |
| `20-physics.js` | 상태(`G`), 바람·클럽·타점 보정, 샷 계산 |
| `30-flow.js` | 턴·홀·라운드 진행, 스코어카드 |
| `40-ui.js` | 클럽 칩, HUD, 팁, 토스트, 바람 나침반, 타점 공 |
| `50-scene.js` | 3D 장면·카메라, 위에서 본 코스 그림(`drawTop`: 3D 바닥 텍스처와 지도 공용) |
| `52-ground.js` | 바닥 재질(잔디·모래 결, 그린·벙커 경계, 벙커 음영) |
| `54-sky.js` | 하늘·구름·먼 산 (파노라마 그림 비추기) |
| `55-nature.js` | 나무·깃발 천 |
| `56-course3d.js` | 코스 3D 배치(바닥, 나무 심기, 깃대, 컵, 경사 화살표, 말뚝) |
| `60-golfer.js` | 골퍼(기본 모델 + Blender 모델), 스윙 자세, 클럽 |
| `70-play.js` | 공·안내선, 화면 드래그 조준, 지도 |
| `80-loop.js` | 매 프레임 업데이트·렌더, 깃발 펄럭임, 카메라 |
| `90-screens.js` | 처음 화면·스테이지 목록·결과·같이하기 화면 전환, 뒤로가기 |

## 바꾼 뒤 확인

```bash
python3 src/build.py                 # game/index.html, preview.html 다시 만들기
cd tools && npm install && npx playwright install chromium   # 처음 한 번
node tools/shots.mjs shots           # shots/ 에 화면 10장 저장 (처음·스테이지·티샷·비행·퍼팅·깃발·나무·지도·도감)
```

`shots.mjs`는 난수를 고정해서 매번 같은 코스·나무로 찍어요. 바꾸기 전에 한 번 찍어 두고(`node tools/shots.mjs shots-before`) 바꾼 뒤 찍어서 비교하면 돼요.
브라우저로 직접 보려면 `cd game && python3 -m http.server 8080` → http://localhost:8080
